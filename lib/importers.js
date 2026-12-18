// ============================================================
// Eloria — Server-Side Academic & Developer Importers
// Strictly allows ONLY HTTPS requests to:
//   - pub.orcid.org (ORCID public API)
//   - api.crossref.org (Crossref public API)
//   - api.github.com (GitHub public API, no token, short cache)
// Never fetches arbitrary user-supplied URLs.
// ============================================================

const FETCH_TIMEOUT_MS = 8000;
const GITHUB_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const githubCache = new Map();

const ORCID_REGEX = /(\d{4}-\d{4}-\d{4}-\d{3}[\dX])/i;
const DOI_REGEX = /^(10\.\d{4,9}\/[-._;()/:A-Z0-9]+)$/i;
const GITHUB_USER_REGEX = /^[a-z0-9](?:[a-z0-9]|-(?=[a-z0-9])){0,38}$/i;

async function fetchJsonWithTimeout(url, headers = {}) {
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:') {
    throw new Error('Only HTTPS requests are permitted.');
  }
  const allowedHosts = new Set(['pub.orcid.org', 'api.crossref.org', 'api.github.com']);
  if (!allowedHosts.has(parsed.hostname)) {
    throw new Error('Host not allowlisted.');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(parsed.toString(), {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'EloriaPortfolioBuilder/1.0 (+https://eloria-iota.vercel.app)',
        ...headers
      },
      signal: controller.signal
    });
    return response;
  } finally {
    clearTimeout(timer);
  }
}

function extractOrcidId(raw) {
  const cleaned = String(raw || '').trim();
  if (!cleaned) return '';
  const match = ORCID_REGEX.exec(cleaned);
  return match ? match[1].toUpperCase() : '';
}

function extractDois(raw) {
  const tokens = String(raw || '')
    .split(/[\s,;]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  const unique = [];
  const seen = new Set();

  for (const token of tokens) {
    let candidate = token
      .replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, '')
      .replace(/^doi:\s*/i, '')
      .replace(/[.,;]+$/, '');

    if (DOI_REGEX.test(candidate) && !seen.has(candidate.toLowerCase())) {
      seen.add(candidate.toLowerCase());
      unique.push(candidate);
    }
    if (unique.length >= 10) break;
  }
  return unique;
}

function extractGithubUsername(raw) {
  let cleaned = String(raw || '').trim();
  if (!cleaned) return '';
  cleaned = cleaned
    .replace(/^https?:\/\/(?:www\.)?github\.com\//i, '')
    .replace(/^@/, '')
    .split(/[/?#]/)[0]
    .trim();

  return GITHUB_USER_REGEX.test(cleaned) ? cleaned : '';
}

async function fetchOrcidWorks(rawOrcid) {
  const orcid = extractOrcidId(rawOrcid);
  if (!orcid) {
    const err = new Error('Please enter a valid ORCID iD (e.g. 0000-0002-1825-0097) 🌸');
    err.status = 400;
    throw err;
  }

  const url = `https://pub.orcid.org/v3.0/${encodeURIComponent(orcid)}/works`;
  const response = await fetchJsonWithTimeout(url);

  if (response.status === 404) {
    return [];
  }
  if (!response.ok) {
    const err = new Error('ORCID is taking a little break right now — you can still add your papers manually below 🌸');
    err.status = 502;
    throw err;
  }

  const data = await response.json().catch(() => null);
  const groups = Array.isArray(data?.group) ? data.group : [];
  const results = [];

  for (const group of groups.slice(0, 25)) {
    const summary = Array.isArray(group['work-summary']) ? group['work-summary'][0] : null;
    if (!summary) continue;

    const title = String(summary?.title?.title?.value || '').trim().slice(0, 400);
    if (!title) continue;

    const year = String(summary?.['publication-date']?.year?.value || '').trim().slice(0, 20);
    const journal = String(summary?.['journal-title']?.value || '').trim().slice(0, 250);

    let doi = '';
    const extIds = summary?.['external-ids']?.['external-id'];
    if (Array.isArray(extIds)) {
      const doiEntry = extIds.find((e) => String(e?.['external-id-type'] || '').toLowerCase() === 'doi');
      if (doiEntry?.['external-id-value']) {
        doi = String(doiEntry['external-id-value']).trim().slice(0, 120);
      }
    }

    const workUrl = String(summary?.url?.value || '').trim();
    const finalUrl = doi
      ? `https://doi.org/${doi}`
      : (workUrl.startsWith('https://') || workUrl.startsWith('http://') ? workUrl.slice(0, 500) : '');

    results.push({
      title,
      authors: '',
      year,
      journal,
      doi,
      url: finalUrl,
      source: 'orcid'
    });
  }

  return results;
}

async function fetchCrossrefByDoi(doi) {
  const url = `https://api.crossref.org/works/${encodeURIComponent(doi)}`;
  const response = await fetchJsonWithTimeout(url);
  if (!response.ok) return null;

  const data = await response.json().catch(() => null);
  const msg = data?.message;
  if (!msg) return null;

  const title = Array.isArray(msg.title) && msg.title[0] ? String(msg.title[0]).trim().slice(0, 400) : '';
  if (!title) return null;

  const rawAuthors = Array.isArray(msg.author) ? msg.author : [];
  const formattedAuthors = rawAuthors
    .slice(0, 6)
    .map((a) => [a.given, a.family].filter(Boolean).join(' ').trim())
    .filter(Boolean);
  const authors = (formattedAuthors.join(', ') + (rawAuthors.length > 6 ? ', et al.' : '')).slice(0, 400);

  const dateParts =
    msg['published-print']?.['date-parts']?.[0] ||
    msg['published-online']?.['date-parts']?.[0] ||
    msg.issued?.['date-parts']?.[0] ||
    [];
  const year = dateParts[0] ? String(dateParts[0]).slice(0, 20) : '';

  const journal = Array.isArray(msg['container-title']) && msg['container-title'][0]
    ? String(msg['container-title'][0]).trim().slice(0, 250)
    : '';

  const cleanDoi = String(msg.DOI || doi).trim().slice(0, 120);

  return {
    title,
    authors,
    year,
    journal,
    doi: cleanDoi,
    url: cleanDoi ? `https://doi.org/${cleanDoi}` : '',
    source: 'crossref'
  };
}

async function fetchPublications({ orcid, dois }) {
  const hasOrcid = Boolean(String(orcid || '').trim());
  const hasDois = Boolean(String(dois || '').trim());

  if (!hasOrcid && !hasDois) {
    const err = new Error('Please paste an ORCID iD or one or more DOIs first 🌸');
    err.status = 400;
    throw err;
  }

  const collected = [];
  const seenKeys = new Set();

  if (hasOrcid) {
    const orcidWorks = await fetchOrcidWorks(orcid);
    for (const item of orcidWorks) {
      const key = (item.doi || item.title).toLowerCase();
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        collected.push(item);
      }
    }
  }

  if (hasDois) {
    const doiList = extractDois(dois);
    if (!doiList.length && !hasOrcid) {
      const err = new Error('Hmm, that didn\'t look like a valid DOI (e.g. 10.1145/3368089.3409741) 🌸');
      err.status = 400;
      throw err;
    }
    const fetched = await Promise.all(doiList.map((d) => fetchCrossrefByDoi(d).catch(() => null)));
    for (const item of fetched) {
      if (!item) continue;
      const key = (item.doi || item.title).toLowerCase();
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        collected.push(item);
      }
    }
  }

  return collected;
}

async function fetchGithubRepos(rawUsername) {
  const username = extractGithubUsername(rawUsername);
  if (!username) {
    const err = new Error('Please enter a valid GitHub username (e.g. eman-khalid) 🌸');
    err.status = 400;
    throw err;
  }

  const cacheKey = username.toLowerCase();
  const cached = githubCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < GITHUB_CACHE_TTL_MS) {
    return { repos: cached.repos, cached: true };
  }

  const url = `https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=30&type=owner`;
  const response = await fetchJsonWithTimeout(url, {
    'Accept': 'application/vnd.github+json'
  });

  if (response.status === 404) {
    const err = new Error(`We couldn't find a GitHub user named "${username}" — double-check the spelling or add your project manually 🌸`);
    err.status = 404;
    throw err;
  }

  if (response.status === 403 || response.status === 429) {
    const err = new Error('GitHub is taking a short breather due to rate limits 😴 Please try again in a few minutes, or add your project manually!');
    err.status = 429;
    throw err;
  }

  if (!response.ok) {
    const err = new Error('GitHub couldn\'t be reached right now — you can still add your projects manually below 🌸');
    err.status = 502;
    throw err;
  }

  const data = await response.json().catch(() => []);
  const repos = (Array.isArray(data) ? data : [])
    .filter((r) => r && !r.private)
    .sort((a, b) => Number(a.fork) - Number(b.fork))
    .slice(0, 20)
    .map((r) => ({
      name: String(r.name || '').trim().slice(0, 200),
      description: String(r.description || '').trim().slice(0, 1500),
      language: String(r.language || '').trim().slice(0, 100),
      link: String(r.html_url || '').trim().slice(0, 500),
      stars: Number(r.stargazers_count) || 0
    }))
    .filter((r) => r.name);

  if (githubCache.size >= 100) {
    const oldestKey = githubCache.keys().next().value;
    if (oldestKey) githubCache.delete(oldestKey);
  }
  githubCache.set(cacheKey, { ts: Date.now(), repos });

  return { repos, cached: false };
}

module.exports = {
  fetchPublications,
  fetchGithubRepos,
  extractOrcidId,
  extractGithubUsername
};
