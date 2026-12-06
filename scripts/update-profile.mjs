import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const USERNAME = "hellokaton";
const TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || "";

const headers = {
  Accept: "application/vnd.github+json",
  "User-Agent": "hellokaton-profile-bot",
  ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}),
};

async function fetchJson(url) {
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

const FALLBACK = {
  username: USERNAME,
  name: "Katon",
  followers: 5190,
  xFollowers: 11933,
  originalRepos: 81,
  personalStars: 13633,
  bladeStars: 5866,
  taleStars: 4801,
  totalStars: 24300,
  contributions365d: 34888,
  yearsCoding: new Date().getUTCFullYear() - 2013,
  refreshedAt: new Date().toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }),
  flagshipRepos: [
    {
      name: "lets-blade/blade",
      stars: 5866,
      forks: 1218,
      tagline: "Lightning-fast Netty Java MVC framework",
      languages: [
        { name: "Java", pct: 94, color: "#b07219" },
        { name: "HTML", pct: 6, color: "#e34c26" },
      ],
    },
    {
      name: "otale/tale",
      stars: 4801,
      forks: 1620,
      tagline: "Minimalist self-hosted Java blog engine",
      languages: [
        { name: "Java", pct: 76, color: "#b07219" },
        { name: "JS", pct: 16, color: "#f1e05a" },
        { name: "CSS", pct: 8, color: "#563d7c" },
      ],
    },
    {
      name: "hellokaton/china-ranking",
      stars: 312,
      forks: 22,
      tagline: "Daily China GitHub real developer ranking",
      languages: [
        { name: "Astro", pct: 68, color: "#ff5a03" },
        { name: "TypeScript", pct: 32, color: "#3178c6" },
      ],
    },
    {
      name: "hellokaton/unsplash-mcp-server",
      stars: 240,
      forks: 25,
      tagline: "Production MCP server for Unsplash search",
      languages: [{ name: "Python", pct: 100, color: "#3572a5" }],
    },
  ],
};

async function main() {
  const data = structuredClone(FALLBACK);

  try {
    const [user, repos, blade, tale] = await Promise.all([
      fetchJson(`https://api.github.com/users/${USERNAME}`),
      fetchJson(
        `https://api.github.com/users/${USERNAME}/repos?per_page=100&type=owner`,
      ),
      fetchJson("https://api.github.com/repos/lets-blade/blade"),
      fetchJson("https://api.github.com/repos/otale/tale"),
    ]);

    const originals = repos.filter((r) => !r.fork);
    const personalStars = originals.reduce(
      (sum, r) => sum + (r.stargazers_count || 0),
      0,
    );
    data.followers = user.followers || data.followers;
    data.originalRepos = originals.length || data.originalRepos;
    data.personalStars = personalStars || data.personalStars;
    data.bladeStars = blade.stargazers_count || data.bladeStars;
    data.taleStars = tale.stargazers_count || data.taleStars;
    data.totalStars = data.personalStars + data.bladeStars + data.taleStars;

    // Update flagship repo live counts
    const byName = new Map(originals.map((r) => [r.full_name, r]));
    data.flagshipRepos[0].stars = data.bladeStars;
    data.flagshipRepos[0].forks = blade.forks_count || data.flagshipRepos[0].forks;
    data.flagshipRepos[1].stars = data.taleStars;
    data.flagshipRepos[1].forks = tale.forks_count || data.flagshipRepos[1].forks;
    for (const item of data.flagshipRepos.slice(2)) {
      const hit = byName.get(item.name);
      if (hit) {
        item.stars = hit.stargazers_count;
        item.forks = hit.forks_count;
      }
    }
  } catch (err) {
    console.warn("REST refresh partial fallback:", err.message);
  }

  // Optional GraphQL live contribution count when GITHUB_TOKEN is provided
  if (TOKEN) {
    try {
      const gqlRes = await fetch("https://api.github.com/graphql", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          query: `{ user(login: "${USERNAME}") { contributionsCollection { contributionCalendar { totalContributions } restrictedContributionsCount } } }`,
        }),
      });
      if (gqlRes.ok) {
        const gql = await gqlRes.json();
        const cc = gql?.data?.user?.contributionsCollection;
        const total =
          (cc?.contributionCalendar?.totalContributions || 0) +
          (cc?.restrictedContributionsCount || 0);
        if (total > 1000) data.contributions365d = total;
      }
    } catch (err) {
      console.warn("GraphQL contrib fallback:", err.message);
    }
  }

  const outDir = path.resolve("data");
  await mkdir(outDir, { recursive: true });
  await writeFile(
    path.join(outDir, "profile.json"),
    `${JSON.stringify(data, null, 2)}\n`,
    "utf8",
  );
  console.log(
    `Updated data/profile.json: ${data.totalStars} stars, ${data.followers} followers, ${data.contributions365d} contributions.`,
  );
}

main();
