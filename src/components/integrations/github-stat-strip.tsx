import { cacheLife, cacheTag } from 'next/cache';
import type { Lang } from '@/lib/types';
import { CountUp } from '@/components/animations';

/* ============================================================
   GitHubStatStrip — server-fetched editorial metrics row.
   Replaces the 3 dark-themed SVG embeds (stats, top-langs, streak)
   with 4 typography-first metrics in the same style as the hero stats.
   ============================================================ */

interface GitHubStatStripProps {
  readonly username: string;
  readonly lang?: Lang;
}

interface RawUser {
  public_repos: number;
  followers: number;
  following: number;
}

interface RawRepo {
  stargazers_count: number;
  language: string | null;
  fork: boolean;
}

interface ComputedStats {
  totalRepos: number | null;
  totalStars: number | null;
  followers: number | null;
  primaryLang: string;
}

// When the GitHub API fails (rate limit, no token, outage) show a dash
// instead of fake zeros.
const FALLBACK: ComputedStats = {
  totalRepos: null,
  totalStars: null,
  followers: null,
  primaryLang: '—',
};

function countOrDash(value: number | null, duration: number) {
  return value === null ? <span>—</span> : <CountUp to={value} duration={duration} />;
}

async function fetchStats(username: string): Promise<ComputedStats> {
  const headers: HeadersInit = { Accept: 'application/vnd.github+json' };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  try {
    const [userRes, reposRes] = await Promise.all([
      fetch(`https://api.github.com/users/${username}`, { headers }),
      fetch(
        `https://api.github.com/users/${username}/repos?per_page=100&type=owner`,
        { headers },
      ),
    ]);

    if (!userRes.ok || !reposRes.ok) return FALLBACK;

    const user = (await userRes.json()) as RawUser;
    const repos = (await reposRes.json()) as RawRepo[];

    const ownRepos = repos.filter((r) => !r.fork);
    const totalStars = ownRepos.reduce(
      (sum, r) => sum + (r.stargazers_count ?? 0),
      0,
    );

    const langCounts = new Map<string, number>();
    for (const repo of ownRepos) {
      if (!repo.language) continue;
      langCounts.set(repo.language, (langCounts.get(repo.language) ?? 0) + 1);
    }
    const primaryLang =
      [...langCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '—';

    return {
      totalRepos: user.public_repos,
      totalStars,
      followers: user.followers,
      primaryLang,
    };
  } catch {
    return FALLBACK;
  }
}

export async function GitHubStatStrip({ username, lang = 'en' }: GitHubStatStripProps) {
  'use cache';
  cacheLife('hours');
  cacheTag('github-stat-strip');

  const stats = await fetchStats(username);

  const labels = {
    repos: { en: 'PUBLIC REPOS', es: 'REPOS PÚBLICOS' },
    stars: { en: 'TOTAL STARS', es: 'TOTAL STARS' },
    lang: { en: 'PRIMARY LANGUAGE', es: 'LENGUAJE PRINCIPAL' },
    followers: { en: 'FOLLOWERS', es: 'SEGUIDORES' },
  } as const;

  return (
    <div className="grid grid-cols-2 gap-x-6 gap-y-8 border-t border-b border-border-hairline py-10">
      <Metric
        value={countOrDash(stats.totalRepos, 1.4)}
        labelEn={labels.repos.en}
        labelEs={labels.repos.es}
        lang={lang}
      />
      <Metric
        value={countOrDash(stats.totalStars, 1.6)}
        labelEn={labels.stars.en}
        labelEs={labels.stars.es}
        lang={lang}
      />
      <Metric
        value={<span>{stats.primaryLang}</span>}
        labelEn={labels.lang.en}
        labelEs={labels.lang.es}
        lang={lang}
      />
      <Metric
        value={countOrDash(stats.followers, 1.2)}
        labelEn={labels.followers.en}
        labelEs={labels.followers.es}
        lang={lang}
      />
    </div>
  );
}

interface MetricProps {
  readonly value: React.ReactNode;
  readonly labelEn: string;
  readonly labelEs: string;
  readonly lang: Lang;
}

function Metric({ value, labelEn, labelEs, lang }: MetricProps) {
  return (
    <div className="min-w-0">
      <p
        className="font-extrabold text-text-primary leading-none truncate"
        style={{ fontSize: 'clamp(1.75rem, 3.5vw, 3rem)' }}
      >
        {value}
      </p>
      <p
        className="label-mono-muted mt-3"
        data-i18n-en={labelEn}
        data-i18n-es={labelEs}
      >
        {lang === 'en' ? labelEn : labelEs}
      </p>
    </div>
  );
}
