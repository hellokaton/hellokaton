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
        goldBright: "#b87a20",
        accent: "#b85d19",
        cells: ["#ebe4d8", "#e2cba4", "#d1a86a", "#b88236", "#8c5914"],
        snakeHead: "#181512",
        snakeBody: "#b87a20",
        snakeEye: "#faf7f2",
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
        goldBright: "#f3b75f",
        accent: "#f3b75f",
        cells: ["#171411", "#4a2e19", "#8c5223", "#c97a2d", "#f3b75f"],
        snakeHead: "#fff1d0",
        snakeBody: "#f2c572",
        snakeEye: "#0b0a09",
        avatarBg: "#161310",
      };

  const starsLabel = fmtK(data.totalStars || 24300);
  const commitsLabel = (data.contributions365d || 35006).toLocaleString("en-US");
  const ghFollowers = fmtShortK(data.followers || 5190);
  const xFollowers = fmtShortK(data.xFollowers || 11933);
  const bladeK = `${((data.bladeStars || 5866) / 1000).toFixed(1)}K★`;
  const taleK = `${((data.taleStars || 4801) / 1000).toFixed(1)}K★`;
  const years = data.yearsCoding || 13;
  const origRepos = data.originalRepos || 81;

  // Build 52x7 contribution cells (origin at x=28, y=318)
  const cell = 12.2;
  const gap = 3.2;
  const gx = 28;
  const gy = 324;
  const cellRects = [];
  for (let col = 0; col < weeks.length; col++) {
    const days = weeks[col];
    for (let row = 0; row < days.length; row++) {
      const lvl = days[row] ?? 0;
      const x = (gx + col * (cell + gap)).toFixed(1);
      const y = (gy + row * (cell + gap)).toFixed(1);
      cellRects.push(
        `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2.2" fill="${c.cells[lvl]}"/>`,
      );
    }
  }

  // Animated 8-segment glowing snake gliding smoothly along row 3 (y = gy + 3*(cell+gap))
  const snakeY = (gy + 3 * (cell + gap)).toFixed(1);
  const step = cell + gap;
  const snakeSegs = [0.24, 0.36, 0.48, 0.62, 0.76, 0.88, 0.96, 1.0]
    .map((op, i) => {
      const sx = (gx + i * step).toFixed(1);
      const isHead = i === 7;
      const eyes = isHead
        ? `<circle cx="${(gx + i * step + cell * 0.72).toFixed(1)}" cy="${(Number(snakeY) + cell * 0.32).toFixed(1)}" r="1.4" fill="${c.snakeEye}"/><circle cx="${(gx + i * step + cell * 0.72).toFixed(1)}" cy="${(Number(snakeY) + cell * 0.68).toFixed(1)}" r="1.4" fill="${c.snakeEye}"/>`
        : "";
      return `<rect x="${sx}" y="${snakeY}" width="${cell}" height="${cell}" rx="2.6" fill="${isHead ? c.snakeHead : c.snakeBody}" opacity="${op}"/>${eyes}`;
    })
    .join("");

  const maxGlidePx = Math.round(42 * step);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 456" width="860" height="456" role="img" aria-label="Katon (@hellokaton) — AI Native Builder. ${starsLabel} GitHub Stars, ${commitsLabel} commits in 365 days.">
  <defs>
    <clipPath id="avatarClip">
      <rect x="772" y="29" width="56" height="56" rx="5"/>
    </clipPath>
    <style>
      .mono { font-family: ui-monospace, "SFMono-Regular", Menlo, Consolas, "Liberation Mono", monospace; }
      .serif { font-family: Georgia, "Instrument Serif", "Times New Roman", serif; }
      .pulse { animation: pulse 2.2s ease-in-out infinite; }
      .snake { animation: glide 14s ease-in-out infinite; }
      @keyframes pulse {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.32; }
      }
      @keyframes glide {
        0%   { transform: translateX(0px); }
        48%  { transform: translateX(${maxGlidePx}px); }
        52%  { transform: translateX(${maxGlidePx}px); }
        100% { transform: translateX(0px); }
      }
      @media (prefers-reduced-motion: reduce) {
        .pulse, .snake { animation: none; }
        .snake { transform: translateX(${Math.round(33 * step)}px); }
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

  <!-- 52-Week Contribution Grid -->
  <g>${cellRects.join("")}</g>

  <!-- Live Gliding Snake (CSS @keyframes, 0 JS) -->
  <g class="snake">${snakeSegs}</g>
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
