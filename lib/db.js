// ============================================================
// Eloria — Neon PostgreSQL Database Helper
// Connects via DATABASE_URL and auto-creates the `portfolios`
// table if it does not exist yet.
// ============================================================

const crypto = require('crypto');
const { neon } = require('@neondatabase/serverless');

let sqlClient = null;
let initPromise = null;

function getSql() {
  const dbUrl = (process.env.DATABASE_URL || '').trim();
  if (!dbUrl) {
    throw new Error('DATABASE_URL environment variable is not set.');
  }
  if (!sqlClient) {
    sqlClient = neon(dbUrl);
  }
  return sqlClient;
}

// Automatically create the portfolios table if it doesn't exist
async function ensurePortfoliosTable() {
  if (!initPromise) {
    initPromise = (async () => {
      const sql = getSql();
      await sql`
        CREATE TABLE IF NOT EXISTS portfolios (
          id SERIAL PRIMARY KEY,
          user_id TEXT NOT NULL UNIQUE,
          full_name TEXT NOT NULL,
          tagline TEXT NOT NULL DEFAULT '',
          bio TEXT NOT NULL DEFAULT '',
          email TEXT NOT NULL DEFAULT '',
          photo TEXT NOT NULL DEFAULT '',
          education JSONB NOT NULL DEFAULT '[]'::jsonb,
          skills JSONB NOT NULL DEFAULT '[]'::jsonb,
          projects JSONB NOT NULL DEFAULT '[]'::jsonb,
          experience JSONB NOT NULL DEFAULT '[]'::jsonb,
          links JSONB NOT NULL DEFAULT '[]'::jsonb,
          publications JSONB NOT NULL DEFAULT '[]'::jsonb,
          template TEXT NOT NULL DEFAULT 'blossom',
          slug TEXT NOT NULL UNIQUE,
          published BOOLEAN NOT NULL DEFAULT FALSE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await sql`
        ALTER TABLE portfolios ADD COLUMN IF NOT EXISTS links JSONB NOT NULL DEFAULT '[]'::jsonb
      `;
      await sql`
        ALTER TABLE portfolios ADD COLUMN IF NOT EXISTS publications JSONB NOT NULL DEFAULT '[]'::jsonb
      `;
      await sql`
        CREATE INDEX IF NOT EXISTS idx_portfolios_slug ON portfolios (slug)
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS admins (
          id SERIAL PRIMARY KEY,
          email TEXT NOT NULL UNIQUE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
    })().catch((err) => {
      // Allow retry on subsequent requests if initialization failed transiently
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

const VALID_TEMPLATES = new Set(['blossom', 'lavender', 'petal', 'executive', 'midnight', 'studio']);
const VALID_LINK_PLATFORMS = new Set([
  'scholar',
  'orcid',
  'linkedin',
  'github',
  'instagram',
  'facebook',
  'youtube',
  'website',
  'other'
]);
const STRICT_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_PHOTO_BYTES = 1024 * 1024; // 1 MB
const PHOTO_DATA_URL_REGEX = /^data:image\/(png|jpeg|jpg|gif|webp);base64,([A-Za-z0-9+/=\s]+)$/;

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

function cleanString(value, maxLength = 2000) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}

function sanitizeUrl(value) {
  const trimmed = cleanString(value, 500);
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch (_) {
    // Allow adding https:// if user typed something like github.com/name
    if (/^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(trimmed)) {
      return `https://${trimmed}`;
    }
  }
  return '';
}

function validateAndSanitizePhoto(photo) {
  if (!photo) return '';
  if (typeof photo !== 'string') {
    const err = new Error('Oops, please choose a valid image file (PNG, JPG, GIF, or WebP) 🌸');
    err.status = 400;
    throw err;
  }
  const trimmed = photo.trim();
  if (!trimmed) return '';

  const match = PHOTO_DATA_URL_REGEX.exec(trimmed);
  if (!match) {
    const err = new Error('Oops, please upload a PNG, JPG, GIF, or WebP image 🌸');
    err.status = 400;
    throw err;
  }

  const base64Body = match[2].replace(/\s+/g, '');
  const padding = base64Body.endsWith('==') ? 2 : base64Body.endsWith('=') ? 1 : 0;
  const decodedBytes = Math.floor((base64Body.length * 3) / 4) - padding;

  if (decodedBytes > MAX_PHOTO_BYTES) {
    const err = new Error('Oops, your profile photo must be smaller than 1 MB 🌸');
    err.status = 400;
    throw err;
  }

  return `data:image/${match[1]};base64,${base64Body}`;
}

function sanitizeEducation(list) {
  if (!Array.isArray(list)) return [];
  return list
    .slice(0, 20)
    .map((ed) => ({
      degree: cleanString(ed?.degree, 200),
      institute: cleanString(ed?.institute, 200),
      dates: cleanString(ed?.dates, 80)
    }))
    .filter((ed) => ed.degree || ed.institute || ed.dates);
}

function sanitizeSkills(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const result = [];
  for (const item of list) {
    const skill = cleanString(item, 80);
    if (!skill) continue;
    const key = skill.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(skill);
    }
    if (result.length >= 50) break;
  }
  return result;
}

function sanitizeProjects(list) {
  if (!Array.isArray(list)) return [];
  return list
    .slice(0, 20)
    .map((pr) => ({
      title: cleanString(pr?.title, 200),
      description: cleanString(pr?.description, 1500),
      tools: cleanString(pr?.tools, 250),
      link: sanitizeUrl(pr?.link)
    }))
    .filter((pr) => pr.title || pr.description || pr.tools || pr.link);
}

function sanitizeExperience(list) {
  if (!Array.isArray(list)) return [];
  return list
    .slice(0, 20)
    .map((ex) => ({
      role: cleanString(ex?.role, 200),
      organization: cleanString(ex?.organization, 200),
      dates: cleanString(ex?.dates, 80),
      description: cleanString(ex?.description, 1500)
    }))
    .filter((ex) => ex.role || ex.organization || ex.dates || ex.description);
}

function detectLinkPlatform(url, rawPlatform) {
  const normalized = String(rawPlatform || '').trim().toLowerCase();
  const lowerUrl = String(url || '').toLowerCase();
  if (lowerUrl.includes('scholar.google.')) return 'scholar';
  if (lowerUrl.includes('orcid.org')) return 'orcid';
  if (lowerUrl.includes('linkedin.com')) return 'linkedin';
  if (lowerUrl.includes('github.com')) return 'github';
  if (lowerUrl.includes('instagram.com')) return 'instagram';
  if (lowerUrl.includes('facebook.com') || lowerUrl.includes('fb.com')) return 'facebook';
  if (lowerUrl.includes('youtube.com') || lowerUrl.includes('youtu.be')) return 'youtube';
  if (VALID_LINK_PLATFORMS.has(normalized)) return normalized;
  return 'website';
}

function sanitizeLinks(list) {
  if (!Array.isArray(list)) return [];
  return list
    .slice(0, 30)
    .map((item) => {
      const url = sanitizeUrl(item?.url);
      if (!url) return null;
      const platform = detectLinkPlatform(url, item?.platform);
      const label = cleanString(item?.label, 80);
      return { platform, label, url };
    })
    .filter(Boolean);
}

function sanitizePublications(list) {
  if (!Array.isArray(list)) return [];
  return list
    .slice(0, 50)
    .map((pub) => {
      const title = cleanString(pub?.title, 400);
      const authors = cleanString(pub?.authors, 400);
      const year = cleanString(String(pub?.year || ''), 20);
      const journal = cleanString(pub?.journal, 250);
      const doi = cleanString(pub?.doi, 120);
      let url = sanitizeUrl(pub?.url);
      if (!url && doi && /^10\.\d{4,9}\//i.test(doi)) {
        url = sanitizeUrl(`https://doi.org/${doi}`);
      }
      const source = ['orcid', 'crossref', 'manual'].includes(pub?.source) ? pub.source : 'manual';
      return { title, authors, year, journal, doi, url, source };
    })
    .filter((pub) => pub.title || pub.authors || pub.doi || pub.url);
}

// Never expose internal user_id in formatted portfolio objects
function formatPortfolioRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    fullName: row.full_name || '',
    tagline: row.tagline || '',
    bio: row.bio || '',
    email: row.email || '',
    photo: row.photo || '',
    education: Array.isArray(row.education) ? row.education : [],
    skills: Array.isArray(row.skills) ? row.skills : [],
    projects: Array.isArray(row.projects) ? row.projects : [],
    experience: Array.isArray(row.experience) ? row.experience : [],
    links: Array.isArray(row.links) ? row.links : [],
    publications: Array.isArray(row.publications) ? row.publications : [],
    template: VALID_TEMPLATES.has(row.template) ? row.template : 'blossom',
    slug: row.slug || '',
    published: Boolean(row.published),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

async function resolveUniqueSlug(rawSlug, fullName, userId, isCustomSlug = false) {
  const sql = getSql();
  const cleanedSlug = cleanString(rawSlug, 80);
  let base = slugify(cleanedSlug || fullName);
  if (!base) {
    base = `student-${crypto.createHash('sha256').update(userId).digest('hex').slice(0, 6)}`;
  }

  const conflict = await sql`
    SELECT user_id FROM portfolios
    WHERE slug = ${base} AND user_id <> ${userId}
    LIMIT 1
  `;

  if (conflict.length === 0) {
    return base;
  }

  if (isCustomSlug && cleanedSlug) {
    const err = new Error('Oops, that portfolio link name is already taken — try adding a number or your middle name 🌸');
    err.status = 409;
    throw err;
  }

  for (let i = 2; i <= 20; i += 1) {
    const candidate = `${base.slice(0, 54)}-${i}`;
    const check = await sql`
      SELECT user_id FROM portfolios
      WHERE slug = ${candidate} AND user_id <> ${userId}
      LIMIT 1
    `;
    if (check.length === 0) return candidate;
  }

  const suffix = crypto.randomBytes(3).toString('hex');
  return `${base.slice(0, 52)}-${suffix}`;
}

async function getPortfolioByUserId(userId) {
  await ensurePortfoliosTable();
  const sql = getSql();
  const rows = await sql`
    SELECT * FROM portfolios
    WHERE user_id = ${userId}
    LIMIT 1
  `;
  return rows[0] ? formatPortfolioRow(rows[0]) : null;
}

async function getPortfolioRecordBySlug(slug) {
  await ensurePortfoliosTable();
  const sql = getSql();
  const normalized = slugify(slug);
  if (!normalized) return null;
  const rows = await sql`
    SELECT * FROM portfolios
    WHERE slug = ${normalized}
    LIMIT 1
  `;
  if (!rows[0]) return null;
  return {
    ownerUserId: rows[0].user_id,
    portfolio: formatPortfolioRow(rows[0])
  };
}

async function upsertPortfolio(userId, payload) {
  await ensurePortfoliosTable();
  const sql = getSql();

  const fullName = cleanString(payload.fullName, 160);
  if (!fullName) {
    const err = new Error('Oops, please fill in your name 🌸');
    err.status = 400;
    throw err;
  }

  const email = cleanString(payload.email, 200);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    const err = new Error('Oops, please enter a valid email address (or leave it blank) 🌸');
    err.status = 400;
    throw err;
  }

  const tagline = cleanString(payload.tagline, 240);
  const bio = cleanString(payload.bio, 2500);
  const photo = validateAndSanitizePhoto(payload.photo);
  const education = sanitizeEducation(payload.education);
  const skills = sanitizeSkills(payload.skills);
  const projects = sanitizeProjects(payload.projects);
  const experience = sanitizeExperience(payload.experience);
  const links = sanitizeLinks(payload.links);
  const publications = sanitizePublications(payload.publications);

  const existing = await getPortfolioByUserId(userId);
  const template = VALID_TEMPLATES.has(payload.template)
    ? payload.template
    : (existing?.template || 'blossom');

  const published = typeof payload.published === 'boolean'
    ? payload.published
    : (existing ? existing.published : false);

  const slug = await resolveUniqueSlug(
    payload.slug !== undefined ? payload.slug : (existing?.slug || ''),
    fullName,
    userId,
    Boolean(payload.isCustomSlug)
  );

  const rows = await sql`
    INSERT INTO portfolios (
      user_id, full_name, tagline, bio, email, photo,
      education, skills, projects, experience, links, publications,
      template, slug, published, updated_at
    )
    VALUES (
      ${userId}, ${fullName}, ${tagline}, ${bio}, ${email}, ${photo},
      ${JSON.stringify(education)}::jsonb,
      ${JSON.stringify(skills)}::jsonb,
      ${JSON.stringify(projects)}::jsonb,
      ${JSON.stringify(experience)}::jsonb,
      ${JSON.stringify(links)}::jsonb,
      ${JSON.stringify(publications)}::jsonb,
      ${template}, ${slug}, ${published}, NOW()
    )
    ON CONFLICT (user_id) DO UPDATE SET
      full_name = EXCLUDED.full_name,
      tagline = EXCLUDED.tagline,
      bio = EXCLUDED.bio,
      email = EXCLUDED.email,
      photo = EXCLUDED.photo,
      education = EXCLUDED.education,
      skills = EXCLUDED.skills,
      projects = EXCLUDED.projects,
      experience = EXCLUDED.experience,
      links = EXCLUDED.links,
      publications = EXCLUDED.publications,
      template = EXCLUDED.template,
      slug = EXCLUDED.slug,
      published = EXCLUDED.published,
      updated_at = NOW()
    RETURNING *
  `;

  return formatPortfolioRow(rows[0]);
}

async function updatePortfolioTemplate(userId, template) {
  await ensurePortfoliosTable();
  if (!VALID_TEMPLATES.has(template)) {
    const err = new Error('Oops, please pick one of the 6 available templates 🌸');
    err.status = 400;
    throw err;
  }
  const sql = getSql();
  const rows = await sql`
    UPDATE portfolios
    SET template = ${template}, updated_at = NOW()
    WHERE user_id = ${userId}
    RETURNING *
  `;
  return rows[0] ? formatPortfolioRow(rows[0]) : null;
}

async function updatePortfolioPublished(userId, published, requestedSlug) {
  await ensurePortfoliosTable();
  const sql = getSql();

  // If the student chose a link name while publishing, validate strictly & check uniqueness
  if (requestedSlug !== undefined) {
    const raw = String(requestedSlug || '').trim();
    if (!raw) {
      const err = new Error('Oops, please choose a portfolio link name 🌸');
      err.status = 400;
      throw err;
    }
    if (raw.length > 60 || !STRICT_SLUG_REGEX.test(raw)) {
      const err = new Error('Oops, use only lowercase letters, numbers, and dashes for your link name (like eman-khalid) 🌸');
      err.status = 400;
      throw err;
    }

    const conflict = await sql`
      SELECT user_id FROM portfolios
      WHERE slug = ${raw} AND user_id <> ${userId}
      LIMIT 1
    `;
    if (conflict.length > 0) {
      const err = new Error('Oops, that link name is already taken — try adding a number or another word 🌸');
      err.status = 409;
      throw err;
    }

    const rows = await sql`
      UPDATE portfolios
      SET published = ${Boolean(published)}, slug = ${raw}, updated_at = NOW()
      WHERE user_id = ${userId}
      RETURNING *
    `;
    return rows[0] ? formatPortfolioRow(rows[0]) : null;
  }

  const rows = await sql`
    UPDATE portfolios
    SET published = ${Boolean(published)}, updated_at = NOW()
    WHERE user_id = ${userId}
    RETURNING *
  `;
  return rows[0] ? formatPortfolioRow(rows[0]) : null;
}

async function isAdminEmail(email) {
  const normalized = String(email || '').trim().toLowerCase();
  if (!normalized) return false;
  await ensurePortfoliosTable();
  const sql = getSql();
  const rows = await sql`
    SELECT 1 FROM admins
    WHERE LOWER(TRIM(email)) = ${normalized}
    LIMIT 1
  `;
  return rows.length > 0;
}

async function addAdminEmail(email) {
  const normalized = String(email || '').trim().toLowerCase();
  if (!normalized) return false;
  await ensurePortfoliosTable();
  const sql = getSql();
  await sql`
    INSERT INTO admins (email)
    VALUES (${normalized})
    ON CONFLICT (email) DO NOTHING
  `;
  return true;
}

async function getAdminDashboardData() {
  await ensurePortfoliosTable();
  const sql = getSql();

  const [portfolioStats] = await sql`
    SELECT
      COUNT(*)::int AS total_portfolios,
      COUNT(*) FILTER (WHERE published = TRUE)::int AS published_count,
      COUNT(*) FILTER (WHERE published = FALSE)::int AS drafts_count
    FROM portfolios
  `;

  let totalStudents = portfolioStats?.total_portfolios || 0;
  try {
    const [userStats] = await sql`SELECT COUNT(*)::int AS total_students FROM neon_auth."user"`;
    if (userStats && typeof userStats.total_students === 'number') {
      totalStudents = userStats.total_students;
    }
  } catch (_) {}

  let rows;
  try {
    rows = await sql`
      SELECT
        p.id,
        p.full_name,
        p.email AS portfolio_email,
        p.template,
        p.slug,
        p.published,
        p.created_at,
        p.updated_at,
        u.email AS account_email
      FROM portfolios p
      LEFT JOIN neon_auth."user" u ON u.id = p.user_id
      ORDER BY p.updated_at DESC
    `;
  } catch (_) {
    rows = await sql`
      SELECT
        id,
        full_name,
        email AS portfolio_email,
        template,
        slug,
        published,
        created_at,
        updated_at
      FROM portfolios
      ORDER BY updated_at DESC
    `;
  }

  return {
    stats: {
      students: totalStudents,
      portfolios: portfolioStats?.total_portfolios || 0,
      published: portfolioStats?.published_count || 0,
      drafts: portfolioStats?.drafts_count || 0
    },
    portfolios: rows.map((row) => ({
      id: row.id,
      fullName: row.full_name || '',
      email: row.account_email || row.portfolio_email || '',
      template: VALID_TEMPLATES.has(row.template) ? row.template : 'blossom',
      slug: row.slug || '',
      published: Boolean(row.published),
      createdAt: row.created_at,
      updatedAt: row.updated_at
    }))
  };
}

async function adminSetPortfolioPublished(portfolioId, published) {
  await ensurePortfoliosTable();
  const id = Number(portfolioId);
  if (!Number.isInteger(id) || id <= 0) return null;
  const sql = getSql();
  const rows = await sql`
    UPDATE portfolios
    SET published = ${Boolean(published)}, updated_at = NOW()
    WHERE id = ${id}
    RETURNING id, full_name, slug, published, updated_at
  `;
  return rows[0] || null;
}

async function adminDeletePortfolio(portfolioId) {
  await ensurePortfoliosTable();
  const id = Number(portfolioId);
  if (!Number.isInteger(id) || id <= 0) return null;
  const sql = getSql();
  const rows = await sql`
    DELETE FROM portfolios
    WHERE id = ${id}
    RETURNING id, full_name
  `;
  return rows[0] || null;
}

module.exports = {
  ensurePortfoliosTable,
  getPortfolioByUserId,
  getPortfolioRecordBySlug,
  upsertPortfolio,
  updatePortfolioTemplate,
  updatePortfolioPublished,
  isAdminEmail,
  addAdminEmail,
  getAdminDashboardData,
  adminSetPortfolioPublished,
  adminDeletePortfolio,
  slugify,
  VALID_TEMPLATES
};
