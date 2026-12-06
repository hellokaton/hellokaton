import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const USERNAME = "hellokaton";
const TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || "";

const headers = {
  Accept: "application/vnd.github+json",
  "User-Agent": "hellokaton-profile-bot",
  ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}),
};

async function fetchJson(url) {
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

function levelToNum(level) {
  const map = {
    NONE: 0,
    FIRST_QUARTILE: 1,
    SECOND_QUARTILE: 2,
    THIRD_QUARTILE: 3,
    FOURTH_QUARTILE: 4,
  };
  return map[level] ?? 0;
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
  contributions365d: 35006,
  yearsCoding: new Date().getUTCFullYear() - 2013,
  refreshedAt: new Date().toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }),
  calendarWeeks: [],
};

async function main() {
  const outDir = path.resolve("data");
  const outFile = path.join(outDir, "profile.json");

  let existing = {};
  if (existsSync(outFile)) {
    try {
      existing = JSON.parse(await readFile(outFile, "utf8"));
    } catch {
      existing = {};
    }
  }

  const data = {
    ...FALLBACK,
    calendarWeeks: Array.isArray(existing.calendarWeeks) ? existing.calendarWeeks : [],
    refreshedAt: FALLBACK.refreshedAt,
    yearsCoding: FALLBACK.yearsCoding,
  };

  try {
    const [user, repos, blade, tale] = await Promise.all([
      fetchJson(`https://api.github.com/users/${USERNAME}`),
      fetchJson(`https://api.github.com/users/${USERNAME}/repos?per_page=100&type=owner`),
      fetchJson("https://api.github.com/repos/lets-blade/blade"),
      fetchJson("https://api.github.com/repos/otale/tale"),
    ]);

    const originals = repos.filter((r) => !r.fork);
    const personalStars = originals.reduce((sum, r) => sum + (r.stargazers_count || 0), 0);
    data.followers = user.followers || data.followers;
    data.originalRepos = originals.length || data.originalRepos;
    data.personalStars = personalStars || data.personalStars;
    data.bladeStars = blade.stargazers_count || data.bladeStars;
    data.taleStars = tale.stargazers_count || data.taleStars;
    data.totalStars = data.personalStars + data.bladeStars + data.taleStars;
  } catch (err) {
    console.warn("REST refresh partial fallback:", err.message);
  }

  if (TOKEN) {
    try {
      const gqlRes = await fetch("https://api.github.com/graphql", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          query: `{
            user(login: "${USERNAME}") {
              contributionsCollection {
                contributionCalendar {
                  totalContributions
                  weeks {
                    contributionDays {
                      contributionLevel
                    }
                  }
                }
                restrictedContributionsCount
              }
            }
          }`,
        }),
        signal: AbortSignal.timeout(10000),
      });
      if (gqlRes.ok) {
        const gql = await gqlRes.json();
        const cc = gql?.data?.user?.contributionsCollection;
        const cal = cc?.contributionCalendar;
        const total = cal?.totalContributions || 0;
        if (total > 1000) data.contributions365d = total;
        if (Array.isArray(cal?.weeks) && cal.weeks.length >= 52) {
          data.calendarWeeks = cal.weeks
            .slice(-52)
            .map((w) => w.contributionDays.map((d) => levelToNum(d.contributionLevel)));
        }
      }
    } catch (err) {
      console.warn("GraphQL contrib fallback:", err.message);
    }
  }

  await mkdir(outDir, { recursive: true });
  await writeFile(outFile, `${JSON.stringify(data, null, 2)}\n`, "utf8");
  console.log(
    `Updated data/profile.json: ${data.totalStars} stars, ${data.followers} followers, ${data.contributions365d} contributions, ${data.calendarWeeks.length} weeks.`,
  );
}

main();
