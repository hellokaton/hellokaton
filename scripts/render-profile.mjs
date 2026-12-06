import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { readFile, unlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

function findChromium() {
  const candidates = [
    process.env.CHROME_PATH,
    path.join(
      os.homedir(),
      ".cache/ms-playwright/chromium-1255/chrome-linux64/chrome",
    ),
    path.join(
      os.homedir(),
      ".cache/ms-playwright/chromium-1248/chrome-linux64/chrome",
    ),
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].filter(Boolean);

  for (const p of candidates) {
    if (existsSync(p)) return p;
  }
  throw new Error(
    "No Chromium binary found. Set CHROME_PATH or install chromium.",
  );
}

async function toDataUri(filePath, mime) {
  const buf = await readFile(filePath);
  return `data:${mime};base64,${buf.toString("base64")}`;
}

function buildHtml(data, imgs, { theme, mobile }) {
  const isLight = theme === "light";
  const accent = isLight ? "#2f54eb" : "#7b8cff";
  const gold = isLight ? "#9a6b16" : "#d4a858";
  const bg = isLight ? "#f6f5f0" : "#08090d";
  const card = isLight ? "#efede6" : "#0e1017";
  const ink = isLight ? "#11131a" : "#f2f4f8";
  const sub = isLight ? "#545b6e" : "#8b92a6";
  const dim = isLight ? "#7f8699" : "#555c72";
  const line = isLight ? "#d8d4ca" : "#1d2130";
  const green = isLight ? "#1a7f37" : "#3fb950";
  const gridC = isLight ? "#c6c1b5" : "#262c3f";

  const width = mobile ? 460 : 960;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: ${width}px;
    background: ${bg};
    color: ${ink};
    font-family: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .mono { font-family: "JetBrains Mono", "SF Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
  .poster {
    width: ${width}px;
    padding: ${mobile ? "22px 20px 18px" : "30px 34px 24px"};
    background:
      radial-gradient(circle at 86% 12%, ${isLight ? "rgba(47,84,235,0.06)" : "rgba(123,140,255,0.09)"}, transparent 42%),
      radial-gradient(circle at 12% 90%, ${isLight ? "rgba(154,107,22,0.05)" : "rgba(212,168,88,0.06)"}, transparent 40%),
      ${bg};
    border: 1px solid ${line};
    position: relative;
  }
  .fig {
    font-size: ${mobile ? "9px" : "10px"};
    letter-spacing: 0.13em;
    text-transform: uppercase;
    color: ${dim};
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 8px;
  }
  .fig b { color: ${accent}; font-weight: 700; }
  .hr { height: 1px; background: ${line}; margin: ${mobile ? "14px 0" : "18px 0"}; }

  .head {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 16px;
  }
  .name {
    font-size: ${mobile ? "25px" : "36px"};
    font-weight: 900;
    letter-spacing: 0.04em;
    line-height: 1.02;
    color: ${accent};
  }
  .tagline {
    font-size: ${mobile ? "12.5px" : "15px"};
    color: ${ink};
    margin-top: 6px;
    font-weight: 500;
  }
  .creds {
    font-size: ${mobile ? "9px" : "10.5px"};
    color: ${sub};
    letter-spacing: 0.06em;
    margin-top: 5px;
    text-transform: uppercase;
  }
  .avatar {
    width: ${mobile ? "50px" : "66px"};
    height: ${mobile ? "50px" : "66px"};
    border-radius: 10px;
    object-fit: cover;
    border: 1px solid ${line};
    flex-shrink: 0;
  }

  .hero-grid {
    display: grid;
    grid-template-columns: ${mobile ? "1fr" : "1.42fr 1fr"};
    gap: ${mobile ? "14px" : "22px"};
    align-items: end;
    margin-top: 16px;
  }
  .mega-num {
    font-size: ${mobile ? "52px" : "74px"};
    font-weight: 900;
    line-height: 0.9;
    letter-spacing: -0.045em;
    color: ${accent};
  }
  .mega-sub {
    font-size: ${mobile ? "9.5px" : "11px"};
    color: ${sub};
    margin-top: 8px;
    letter-spacing: 0.04em;
  }
  .wave { width: 100%; height: 44px; display: block; margin-top: 6px; }

  .radar-box {
    display: flex;
    flex-direction: column;
    align-items: center;
    ${mobile ? `border-top: 1px solid ${line}; padding-top: 12px;` : `border-left: 1px solid ${line}; padding-left: 20px;`}
  }
  .score-row {
    display: flex; align-items: baseline; gap: 6px; margin-top: 4px;
  }
  .score { font-size: 28px; font-weight: 900; color: ${accent}; }

  .kpis {
    display: grid;
    grid-template-columns: ${mobile ? "repeat(3, 1fr)" : "repeat(5, 1fr)"};
    gap: 12px;
    padding: 15px 0;
    border-top: 1px solid ${line};
    border-bottom: 1px solid ${line};
    margin: 18px 0;
  }
  .kpi-v { font-size: ${mobile ? "18px" : "22px"}; font-weight: 800; color: ${ink}; letter-spacing: -0.025em; }
  .kpi-v.acc { color: ${accent}; }
  .kpi-v.gold { color: ${gold}; }
  .kpi-l { font-size: 9px; color: ${dim}; letter-spacing: 0.08em; margin-top: 3px; text-transform: uppercase; }

  .shots {
    display: grid;
    grid-template-columns: ${mobile ? "1fr 1fr" : "repeat(4, 1fr)"};
    gap: 10px;
    margin: 10px 0 18px;
  }
  .shot {
    border: 1px solid ${line};
    border-radius: 7px;
    overflow: hidden;
    background: ${card};
  }
  .shot img {
    width: 100%;
    aspect-ratio: 16 / 10;
    object-fit: cover;
    display: block;
    border-bottom: 1px solid ${line};
  }
  .shot-cap {
    padding: 6px 8px;
    font-size: 10px;
    display: flex;
    justify-content: space-between;
    color: ${ink};
  }
  .shot-cap span:last-child { color: ${dim}; }

  .stack {
    display: grid;
    grid-template-columns: ${mobile ? "repeat(3, 1fr)" : "repeat(6, 1fr)"};
    gap: 8px;
    margin: 10px 0 18px;
  }
  .stack-item {
    border: 1px solid ${accent};
    border-radius: 4px;
    padding: 7px 8px;
    font-size: 11.5px;
    font-weight: 700;
    color: ${accent};
    text-align: center;
  }

  .cols {
    display: grid;
    grid-template-columns: ${mobile ? "1fr" : "1.14fr 1fr"};
    gap: ${mobile ? "18px" : "26px"};
  }
  .repo { margin-bottom: 13px; }
  .repo:last-child { margin-bottom: 0; }
  .repo-top { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
  .repo-name { font-size: 13.5px; font-weight: 700; color: ${ink}; }
  .repo-stars { font-size: 10.5px; color: ${sub}; white-space: nowrap; }
  .bar { height: 6px; border-radius: 2px; overflow: hidden; display: flex; background: ${line}; margin: 6px 0 5px; }
  .lang-meta { font-size: 10px; color: ${dim}; display: flex; flex-wrap: wrap; gap: 10px; }

  .ai-item {
    padding-left: 12px;
    border-left: 2px solid ${line};
    margin-bottom: 13px;
  }
  .ai-item:last-child { margin-bottom: 0; }
  .ai-title { font-size: 13.5px; font-weight: 700; color: ${accent}; }
  .ai-desc { font-size: 11px; color: ${sub}; margin-top: 3px; line-height: 1.45; }
  .ai-stat { font-size: 10px; margin-top: 4px; display: flex; gap: 12px; }

  .footer {
    margin-top: 18px;
    padding-top: 12px;
    border-top: 1px solid ${line};
    display: flex;
    justify-content: space-between;
    font-size: 9.5px;
    color: ${dim};
    letter-spacing: 0.06em;
  }
</style>
</head>
<body>
  <div class="poster" id="poster">
    <div class="fig mono">
      <span><b>FIG_000</b> / PUBLIC AI NATIVE BUILDER PROFILE</span>
      <span>@HELLOKATON · UTC+8</span>
    </div>

    <div class="head">
      <div>
        <div class="name mono">KATON // HELLOKATON</div>
        <div class="tagline">Building AI agent harnesses, MCP infrastructure &amp; high-craft developer tools.</div>
        <div class="creds mono">CREATOR OF BLADE (${(data.bladeStars / 1000).toFixed(1)}K★) &amp; TALE (${(data.taleStars / 1000).toFixed(1)}K★) · ARTIFOX.APP · ${(data.xFollowers / 1000).toFixed(1)}K 𝕏</div>
      </div>
      <img class="avatar" src="${imgs.avatar}" alt="Katon" />
    </div>

    <div class="hero-grid">
      <div>
        <div class="fig mono"><span><b>FIG_001</b> / OPEN-SOURCE IMPACT</span><span>LIVE GITHUB DATA</span></div>
        <div class="mega-num mono">${data.totalStars.toLocaleString()}+</div>
        <div class="mega-sub mono">CUMULATIVE STARS (PERSONAL ${(data.personalStars / 1000).toFixed(1)}K + BLADE ${(data.bladeStars / 1000).toFixed(1)}K + TALE ${(data.taleStars / 1000).toFixed(1)}K)</div>
        <svg class="wave" viewBox="0 0 460 44" fill="none">
          <path d="M0 30 Q 115 4, 230 23 T 460 16" stroke="${accent}" stroke-width="1.35" stroke-dasharray="2.5 4.5" opacity="0.9"/>
          <path d="M0 36 Q 115 12, 230 30 T 460 23" stroke="${accent}" stroke-width="1.1" stroke-dasharray="2 5.5" opacity="0.52"/>
          <path d="M0 41 Q 115 20, 230 36 T 460 30" stroke="${accent}" stroke-width="0.9" stroke-dasharray="1.5 6" opacity="0.28"/>
          <circle cx="305" cy="21" r="3.5" fill="${gold}"/>
        </svg>
      </div>

      <div class="radar-box">
        <div class="fig mono" style="width:100%;"><span><b>FIG_002</b> / BUILDER RADAR</span></div>
        <svg width="230" height="142" viewBox="0 0 230 146" fill="none">
          <polygon points="115,16 176,56 153,122 77,122 54,56" stroke="${gridC}" stroke-width="1.1" fill="none"/>
          <polygon points="115,37 156,64 140,108 90,108 74,64" stroke="${gridC}" stroke-width="0.9" stroke-dasharray="2.5 2.5" fill="none"/>
          <polygon points="115,58 135,71 127,93 103,93 95,71" stroke="${gridC}" stroke-width="0.8" fill="none"/>
          <polygon points="115,19 172,58 149,117 82,115 60,59" fill="${accent}" fill-opacity="0.18" stroke="${accent}" stroke-width="1.8"/>
          <g fill="${sub}" font-family="ui-monospace,monospace" font-size="8.5" font-weight="600" text-anchor="middle">
            <text x="115" y="10">AI AGENTS</text>
            <text x="202" y="59">SHIPPING</text>
            <text x="164" y="138">CRAFT</text>
            <text x="66" y="138">SYSTEMS</text>
            <text x="28" y="59">OSS</text>
          </g>
        </svg>
        <div class="score-row mono">
          <span class="score">98.4</span>
          <span style="font-size:12px;color:${sub};">/100</span>
          <span style="font-size:9px;color:${dim};margin-left:4px;">BUILDER INDEX</span>
        </div>
      </div>
    </div>

    <div class="kpis mono">
      <div><div class="kpi-v acc">${data.contributions365d.toLocaleString()}</div><div class="kpi-l">COMMITS / 365D</div></div>
      <div><div class="kpi-v">${data.followers.toLocaleString()}</div><div class="kpi-l">GH FOLLOWERS</div></div>
      <div><div class="kpi-v gold">${data.xFollowers.toLocaleString()}</div><div class="kpi-l">𝕏 FOLLOWERS</div></div>
      <div><div class="kpi-v">${data.originalRepos}</div><div class="kpi-l">ORIGINAL REPOS</div></div>
      <div><div class="kpi-v acc">${data.yearsCoding} YRS</div><div class="kpi-l">SINCE 2013</div></div>
    </div>

    <div class="fig mono"><span><b>FIG_003</b> / SHIPPED VISUAL ARTIFACTS · 2025–2026</span><span>HELLOKATON.ME</span></div>
    <div class="shots">
      <div class="shot"><img src="${imgs.y2k}" alt="y2k-agent-themes"/><div class="shot-cap mono"><span>y2k-themes</span><span>T3/DSH</span></div></div>
      <div class="shot"><img src="${imgs.pourlab}" alt="game-copycat"/><div class="shot-cap mono"><span>game-copycat</span><span>Skill</span></div></div>
      <div class="shot"><img src="${imgs.ranking}" alt="china-ranking"/><div class="shot-cap mono"><span>china-rank</span><span>312★</span></div></div>
      <div class="shot"><img src="${imgs.namesage}" alt="namesage"/><div class="shot-cap mono"><span>namesage</span><span>49★</span></div></div>
    </div>

    <div class="fig mono"><span><b>FIG_004</b> / CORE STACK &amp; AGENT HARNESS</span></div>
    <div class="stack mono">
      <div class="stack-item">TypeScript</div>
      <div class="stack-item">Next.js 16</div>
      <div class="stack-item">Python</div>
      <div class="stack-item">MCP / Skills</div>
      <div class="stack-item">Go</div>
      <div class="stack-item">Java</div>
    </div>

    <div class="hr"></div>

    <div class="cols">
      <div>
        <div class="fig mono"><span><b>FIG_005</b> / FLAGSHIP REPOSITORIES</span><span>BY STARS</span></div>
        ${data.flagshipRepos
          .map(
            (r) => `
          <div class="repo">
            <div class="repo-top mono">
              <span class="repo-name">${r.name}</span>
              <span class="repo-stars">${r.stars.toLocaleString()}★ · ${r.forks.toLocaleString()} forks</span>
            </div>
            <div class="bar">${r.languages.map((l) => `<span style="width:${l.pct}%;background:${l.color}"></span>`).join("")}</div>
            <div class="lang-meta mono">
              ${r.languages.map((l) => `<span><span style="color:${l.color}">●</span> ${l.name} ${l.pct}%</span>`).join("")}
              <span>${r.tagline}</span>
            </div>
          </div>`,
          )
          .join("")}
      </div>

      <div>
        <div class="fig mono"><span><b>FIG_006</b> / AI PRODUCTS &amp; AGENT LAB</span><span>2026</span></div>
        <div class="ai-item">
          <div class="ai-title mono">artifox.app</div>
          <div class="ai-desc">AI image &amp; video creation workspace engineered for creators and personal brands.</div>
          <div class="ai-stat mono"><span style="color:${green};">● PRODUCTION</span><span style="color:${dim};">Next.js · PG18 · Workers</span></div>
        </div>
        <div class="ai-item">
          <div class="ai-title mono">hellokaton/game-copycat</div>
          <div class="ai-desc">Agent Skill: single prompt → provably-correct playable web game + browser verify.</div>
          <div class="ai-stat mono"><span style="color:${green};">+CLAUDE CODE</span><span style="color:${gold};">+CODEX</span></div>
        </div>
        <div class="ai-item">
          <div class="ai-title mono">hellokaton/just-icon · text-polish</div>
          <div class="ai-desc">Go AI icon generation CLI (144★) &amp; WXT inline AI Chrome extension (114★).</div>
          <div class="ai-stat mono"><span style="color:${accent};">258★ COMBINED</span><span style="color:${dim};">Go · WXT · TS</span></div>
        </div>
        <div class="ai-item">
          <div class="ai-title mono">hellokaton.me/llms.txt</div>
          <div class="ai-desc">Agent-readable portfolio surface with bilingual EN/ZH &amp; interactive 3D WebGL.</div>
          <div class="ai-stat mono"><span style="color:${green};">● LLMS.TXT V2</span><span style="color:${dim};">3D WebGL · Next 16</span></div>
        </div>
      </div>
    </div>

    <div class="footer mono">
      <span>SOURCE / PUBLIC GITHUB DATA · AUTO-RENDERED 2X RETINA</span>
      <span>REFRESHED ${data.refreshedAt.toUpperCase()}</span>
    </div>
  </div>
</body>
</html>`;
}

async function renderVariant(chrome, html, outPath, width, height) {
  const tmpHtml = path.join(os.tmpdir(), `katon-poster-${Date.now()}-${Math.random().toString(36).slice(2)}.html`);
  await writeFile(tmpHtml, html, "utf8");
  try {
    execFileSync(
      chrome,
      [
        "--headless=new",
        "--no-sandbox",
        "--disable-gpu",
        "--hide-scrollbars",
        "--force-device-scale-factor=2",
        `--window-size=${width},${height}`,
        `--screenshot=${outPath}`,
        `file://${tmpHtml}`,
      ],
      { stdio: "ignore" },
    );
  } finally {
    await unlink(tmpHtml).catch(() => {});
  }
}

async function main() {
  const chrome = findChromium();
  const data = JSON.parse(await readFile("data/profile.json", "utf8"));

  const imgs = {
    avatar: await toDataUri("assets/sources/avatar.webp", "image/webp"),
    y2k: await toDataUri("assets/sources/y2k.webp", "image/webp"),
    pourlab: await toDataUri("assets/sources/pourlab.png", "image/png"),
    ranking: await toDataUri("assets/sources/ranking.png", "image/png"),
    namesage: await toDataUri("assets/sources/namesage.png", "image/png"),
  };

  const variants = [
    { theme: "dark", mobile: false, width: 960, height: 1120, file: "assets/katon-profile-dark.png" },
    { theme: "light", mobile: false, width: 960, height: 1120, file: "assets/katon-profile-light.png" },
    { theme: "dark", mobile: true, width: 460, height: 1758, file: "assets/katon-profile-mobile-dark.png" },
    { theme: "light", mobile: true, width: 460, height: 1758, file: "assets/katon-profile-mobile-light.png" },
  ];

  for (const v of variants) {
    const html = buildHtml(data, imgs, { theme: v.theme, mobile: v.mobile });
    await renderVariant(chrome, html, path.resolve(v.file), v.width, v.height);
    console.log(`Rendered ${v.file} (${v.width}x${v.height} @2x)`);
  }
}

main();
