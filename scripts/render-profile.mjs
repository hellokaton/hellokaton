import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

function fmtK(n) {
  return `${Math.floor(n / 1000)}K+`;
}

function fmtShortK(n) {
  return `${(n / 1000).toFixed(1)}K`;
}

function buildFallbackWeeks() {
  const weeks = [];
  for (let c = 0; c < 52; c++) {
    const col = [];
    for (let r = 0; r < 7; r++) {
      const seed = (c * 19 + r * 31) % 100;
      const boost = c > 38 ? 35 : 0;
      const v = seed + boost;
      col.push(v > 95 ? 4 : v > 78 ? 3 : v > 58 ? 2 : v > 36 ? 1 : 0);
    }
    weeks.push(col);
  }
  return weeks;
}

/**
 * Generate a lively, real-corner-turning arcade snake path across the 52x7 grid
 * that actively hunts bright contribution cells (levels 1..4) without teleporting.
 */
function buildSnakePath(weeks) {
  const cols = weeks.length;
  const rows = 7;
  const visited = new Set();
  const key = (c, r) => `${c},${r}`;

  // Collect all active (non-zero) cells, prioritizing bright peaks on the right & scattered clusters
  const targets = [];
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const lvl = weeks[c][r] ?? 0;
      if (lvl > 0) targets.push({ c, r, lvl });
    }
  }

  // Start near left-middle on a real active cell
  let cur = { c: 0, r: 3 };
  const path = [{ ...cur }];
  visited.add(key(cur.c, cur.r));

  const MAX_STEPS = 175;

  // Greedy nearest-bright-target hunter with Manhattan stepping (always 1 orthogonal step, real 90deg turns)
  while (path.length < MAX_STEPS) {
    // Pick best unvisited target: balance proximity + brightness + gentle left-to-right flow
    let best = null;
    let bestScore = Infinity;
    for (const t of targets) {
      if (visited.has(key(t.c, t.r))) continue;
      const dist = Math.abs(t.c - cur.c) + Math.abs(t.r - cur.r);
      if (dist === 0) continue;
      // Favor nearby cells, boost high-level cells, sweep all the way to the right-side commit peaks
      const backwardPenalty = t.c < cur.c ? 9.0 : 0;
      const brightBonus = t.lvl * 1.5;
      const score = dist + backwardPenalty - brightBonus;
      if (score < bestScore) {
        bestScore = score;
        best = t;
      }
    }

    if (!best) break;

    // Walk orthogonally to `best`, alternating axis preference for organic S-curves
    let guard = 0;
    while ((cur.c !== best.c || cur.r !== best.r) && path.length < MAX_STEPS && guard < 80) {
      guard++;
      const dc = Math.sign(best.c - cur.c);
      const dr = Math.sign(best.r - cur.r);
      const candidates = [];
      if (dc !== 0) candidates.push({ c: cur.c + dc, r: cur.r });
      if (dr !== 0) candidates.push({ c: cur.c, r: cur.r + dr });

      // Prefer unvisited orthogonal step, or alternate vertical/horizontal to make lively turns
      let next = candidates.find((p) => !visited.has(key(p.c, p.r)));
      if (!next) {
        next = candidates[path.length % candidates.length] || candidates[0];
      }
      cur = next;
      path.push({ ...cur });
      visited.add(key(cur.c, cur.r));
    }
  }

  return path;
}

function buildSvg(data, avatarDataUri, theme) {
  const isLight = theme === "light";
  const weeks =
    Array.isArray(data.calendarWeeks) && data.calendarWeeks.length >= 52
      ? data.calendarWeeks.slice(-52)
      : buildFallbackWeeks();

  const c = isLight
    ? {
        bg: "#faf7f2",
        card: "#f2ede4",
        border: "#dfd6c7",
        divider: "#e5ddd0",
        ink: "#181512",
        sub: "#4a433b",
        muted: "#7d7366",
        gold: "#9c681c",
        accent: "#b85d19",
        cells: ["#ebe4d8", "#e2cba4", "#d1a86a", "#b88236", "#8c5914"],
        eaten: "#f3eee5",
        flash: "#ff8c38",
        snakeHead: "#181512",
        snakeBody: "#b87a20",
        snakeTail: "#d4a359",
        avatarBg: "#efe9df",
      }
    : {
        bg: "#0c0b0a",
        card: "#13110e",
        border: "#2c241b",
        divider: "#241e17",
        ink: "#f5efe6",
        sub: "#dfd7ca",
        muted: "#8c8172",
        gold: "#d4a359",
        accent: "#f3b75f",
        cells: ["#171411", "#4a2e19", "#8c5223", "#c97a2d", "#f3b75f"],
        eaten: "#110f0d",
        flash: "#fff4d6",
        snakeHead: "#fff4d6",
        snakeBody: "#f3b75f",
        snakeTail: "#b57b2a",
        avatarBg: "#161310",
      };

  const starsLabel = fmtK(data.totalStars || 24300);
  const commitsLabel = (data.contributions365d || 35012).toLocaleString("en-US");
  const ghFollowers = fmtShortK(data.followers || 5190);
  const xFollowers = fmtShortK(data.xFollowers || 11933);
  const bladeK = `${((data.bladeStars || 5866) / 1000).toFixed(1)}K★`;
  const taleK = `${((data.taleStars || 4801) / 1000).toFixed(1)}K★`;
  const years = data.yearsCoding || 13;
  const origRepos = data.originalRepos || 81;

  const cell = 12.2;
  const gap = 3.2;
  const step = cell + gap;
  const gx = 28;
  const gy = 324;

  // Compute real multi-turn arcade snake path
  const snakePath = buildSnakePath(weeks);
  const N = snakePath.length;
  const DUR = 20; // 20s full lively loop sweeping all 52 weeks (~115ms per step)
  const SNAKE_LEN = 8;

  // Map first visit step for each cell so cells actually flash & get eaten on contact!
  const eatenAt = new Map();
  for (let i = 0; i < N; i++) {
    const k = `${snakePath[i].c},${snakePath[i].r}`;
    if (!eatenAt.has(k)) eatenAt.set(k, i);
  }

  const cellCss = [];
  const cellRects = [];
  let eatIdx = 0;

  for (let col = 0; col < weeks.length; col++) {
    const days = weeks[col];
    for (let row = 0; row < days.length; row++) {
      const lvl = days[row] ?? 0;
      const x = (gx + col * step).toFixed(1);
      const y = (gy + row * step).toFixed(1);
      const baseFill = c.cells[lvl];
      const hitStep = eatenAt.get(`${col},${row}`);

      if (hitStep !== undefined && lvl > 0) {
        const cls = `e${eatIdx++}`;
        const pHit = ((hitStep / N) * 92).toFixed(2);
        const pBefore = Math.max(0, Number(pHit) - 0.15).toFixed(2);
        const pFlash = Math.min(95, Number(pHit) + 1.1).toFixed(2);
        cellCss.push(
          `.${cls}{animation:${cls} ${DUR}s linear infinite}@keyframes ${cls}{0%,${pBefore}%{fill:${baseFill}}${pHit}%{fill:${c.flash}}${pFlash}%,95%{fill:${c.eaten}}100%{fill:${baseFill}}}`,
        );
        cellRects.push(
          `<rect class="${cls}" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2.2" fill="${baseFill}"/>`,
        );
      } else {
        cellRects.push(
          `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2.2" fill="${baseFill}"/>`,
        );
      }
    }
  }

  // Generate per-segment CSS keyframes so each segment bends independently around every 90deg corner!
  const segCss = [];
  const segRects = [];
  const segSizes = [12.6, 11.8, 11.2, 10.6, 9.8, 9.0, 8.2, 7.2];
  const segOpacities = [1.0, 0.96, 0.9, 0.84, 0.76, 0.66, 0.54, 0.42];

  for (let s = 0; s < SNAKE_LEN; s++) {
    const frames = [];
    for (let i = 0; i < N; i++) {
      const idx = Math.max(0, i - s);
      const pt = snakePath[idx];
      const pct = ((i / (N - 1)) * 93).toFixed(2);
      const tx = (gx + pt.c * step + (cell - segSizes[s]) / 2).toFixed(1);
      const ty = (gy + pt.r * step + (cell - segSizes[s]) / 2).toFixed(1);
      frames.push(`${pct}%{transform:translate(${tx}px,${ty}px)}`);
    }
    // Hold at end briefly, then fade out cleanly at 97% before restarting at 0%
    const lastPt = snakePath[Math.max(0, N - 1 - s)];
    const ltx = (gx + lastPt.c * step + (cell - segSizes[s]) / 2).toFixed(1);
    const lty = (gy + lastPt.r * step + (cell - segSizes[s]) / 2).toFixed(1);
    frames.push(`95%{transform:translate(${ltx}px,${lty}px);opacity:${segOpacities[s]}}`);
    frames.push(`97.5%{transform:translate(${ltx}px,${lty}px);opacity:0}`);
    const p0 = snakePath[0];
    const tx0 = (gx + p0.c * step + (cell - segSizes[s]) / 2).toFixed(1);
    const ty0 = (gy + p0.r * step + (cell - segSizes[s]) / 2).toFixed(1);
    frames.push(`99%{transform:translate(${tx0}px,${ty0}px);opacity:0}`);
    frames.push(`100%{transform:translate(${tx0}px,${ty0}px);opacity:${segOpacities[s]}}`);

    segCss.push(`.s${s}{animation:s${s} ${DUR}s linear infinite}@keyframes s${s}{${frames.join("")}}`);

    const fill = s === 0 ? c.snakeHead : s >= 5 ? c.snakeTail : c.snakeBody;
    const rx = s === 0 ? 3.2 : 2.8;
    // Render tail first, head last so head stays on top
    segRects.unshift(
      `<rect class="s${s}" x="0" y="0" width="${segSizes[s]}" height="${segSizes[s]}" rx="${rx}" fill="${fill}" opacity="${segOpacities[s]}"/>`,
    );
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 456" width="860" height="456" role="img" aria-label="Katon (@hellokaton) — AI Native Builder. ${starsLabel} GitHub Stars, ${commitsLabel} commits in 365 days.">
  <defs>
    <clipPath id="avatarClip">
      <rect x="772" y="29" width="56" height="56" rx="5"/>
    </clipPath>
    <style>
      .mono { font-family: ui-monospace, "SFMono-Regular", Menlo, Consolas, "Liberation Mono", monospace; }
      .serif { font-family: Georgia, "Instrument Serif", "Times New Roman", serif; }
      .pulse { animation: pulse 1.8s ease-in-out infinite; }
      @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.28; } }
      ${cellCss.join("\n      ")}
      ${segCss.join("\n      ")}
      @media (prefers-reduced-motion: reduce) {
        * { animation: none !important; }
      }
    </style>
  </defs>

  <!-- Outer Card -->
  <rect x="1" y="1" width="858" height="454" rx="7" fill="${c.bg}" stroke="${c.border}" stroke-width="1.2"/>

  <!-- Top Editorial Masthead -->
  <text x="28" y="40" class="mono" font-size="11" letter-spacing="2.2" fill="${c.gold}">EDITION 2026 // @HELLOKATON</text>
  <text x="28" y="82" class="serif" font-size="38" fill="${c.ink}">Build with <tspan fill="${c.gold}" font-style="italic">Taste &amp; Agents.</tspan></text>

  <!-- Top-Right Identity + Full-Color Avatar -->
  <text x="756" y="42" text-anchor="end" class="mono" font-size="12" font-weight="700" fill="${c.ink}">Katon</text>
  <text x="756" y="60" text-anchor="end" class="mono" font-size="11" fill="${c.muted}">${ghFollowers} GH · ${xFollowers} X</text>
  <text x="756" y="78" text-anchor="end" class="mono" font-size="11" fill="${c.gold}">UTC+8</text>
  <rect x="769" y="26" width="62" height="62" rx="7" fill="${c.avatarBg}" stroke="${c.gold}" stroke-width="1.5"/>
  <image href="${avatarDataUri}" x="772" y="29" width="56" height="56" preserveAspectRatio="xMidYMid slice" clip-path="url(#avatarClip)"/>

  <!-- Divider 1 -->
  <line x1="28" y1="106" x2="832" y2="106" stroke="${c.divider}" stroke-width="1"/>

  <!-- Middle Left: Aligned Terminal Commands -->
  <g class="mono" font-size="13" fill="${c.sub}">
    <text x="28" y="142"><tspan fill="${c.gold}">$ whoami</tspan></text>
    <text x="108" y="142" fill="${c.muted}">→</text>
    <text x="130" y="142">AI Native Builder · ${years} yrs open source</text>

    <text x="28" y="170"><tspan fill="${c.gold}">$ now</tspan></text>
    <text x="108" y="170" fill="${c.muted}">→</text>
    <text x="130" y="170"><tspan fill="${c.gold}">artifox.app</tspan> · Agent Harnesses · MCP</text>

    <text x="28" y="198"><tspan fill="${c.gold}">$ roots</tspan></text>
    <text x="108" y="198" fill="${c.muted}">→</text>
    <text x="130" y="198">Blade (${bladeK}) · Tale (${taleK}) · ${origRepos} Repos</text>

    <text x="28" y="226"><tspan fill="${c.gold}">$ stack</tspan></text>
    <text x="108" y="226" fill="${c.muted}">→</text>
    <text x="130" y="226">TypeScript · Astro 7 · Python · Go · Java</text>
  </g>

  <!-- Middle Right: Architectural Stamp Metric Boxes -->
  <g class="mono">
    <rect x="598" y="124" width="112" height="58" rx="5" fill="${c.card}" stroke="${c.border}"/>
    <text x="654" y="152" text-anchor="middle" font-size="20" font-weight="700" fill="${c.gold}">${starsLabel}</text>
    <text x="654" y="170" text-anchor="middle" font-size="9.5" letter-spacing="1.2" fill="${c.muted}">STARS</text>

    <rect x="720" y="124" width="112" height="58" rx="5" fill="${c.card}" stroke="${c.border}"/>
    <text x="776" y="152" text-anchor="middle" font-size="20" font-weight="700" fill="${c.ink}">${years}y</text>
    <text x="776" y="170" text-anchor="middle" font-size="9.5" letter-spacing="1.2" fill="${c.muted}">UPTIME</text>

    <rect x="598" y="192" width="234" height="40" rx="5" fill="${c.card}" stroke="${c.border}"/>
    <text x="612" y="216" font-size="10.5" letter-spacing="1" fill="${c.muted}">AGENT</text>
    <text x="818" y="216" text-anchor="end" font-size="11.5" fill="${c.gold}">hellokaton.me/llms.txt</text>
  </g>

  <!-- Divider 2 -->
  <line x1="28" y1="262" x2="832" y2="262" stroke="${c.divider}" stroke-width="1"/>

  <!-- Bottom Arcade HUD + Live Animated Contribution Snake -->
  <g class="mono">
    <text x="28" y="302" font-size="11" font-weight="700" fill="${c.accent}"><tspan class="pulse">▶</tspan> SNAKE.EXE · PLAYABLE TELEMETRY</text>
    <text x="832" y="302" text-anchor="end" font-size="11" fill="${c.muted}">SCORE <tspan fill="${c.ink}" font-weight="700">${commitsLabel}</tspan>  |  HIGH <tspan fill="${c.gold}" font-weight="700">${starsLabel} ★</tspan></text>
  </g>

  <!-- 52-Week Contribution Grid (cells flash & get eaten as snake visits) -->
  <g>${cellRects.join("")}</g>

  <!-- Live Multi-Turn Articulated Snake (each segment independently follows corners) -->
  <g>${segRects.join("")}</g>
</svg>
`;
}

async function main() {
  const data = JSON.parse(await readFile(path.resolve("data/profile.json"), "utf8"));
  const avatarBuf = await readFile(path.resolve("assets/sources/avatar.webp"));
  const avatarDataUri = `data:image/webp;base64,${avatarBuf.toString("base64")}`;

  const outDir = path.resolve("assets");
  await mkdir(outDir, { recursive: true });

  for (const theme of ["dark", "light"]) {
    const svg = buildSvg(data, avatarDataUri, theme);
    const outPath = path.join(outDir, `katon-profile-${theme}.svg`);
    await writeFile(outPath, svg, "utf8");
    console.log(`Generated ${outPath} (${(Buffer.byteLength(svg) / 1024).toFixed(1)} KB)`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
