// ============================================================
// Eloria — Express Server
// Connects to Neon PostgreSQL (DATABASE_URL) and Neon Auth
// (DATABASE_VITE_NEON_AUTH_URL).
// Works both locally (npm start) and when deployed on Vercel.
// ============================================================

const path = require('path');
const express = require('express');
require('dotenv').config();

const {
  ensurePortfoliosTable,
  getPortfolioByUserId,
  getPortfolioRecordBySlug,
  upsertPortfolio,
  updatePortfolioTemplate,
  updatePortfolioPublished,
  isAdminEmail,
  getAdminDashboardData,
  adminSetPortfolioPublished,
  adminDeletePortfolio,
  slugify
} = require('./lib/db');

const {
  signUpWithEmail,
  signInWithEmail,
  getSession,
  signOutSession,
  setSessionCookie,
  clearSessionCookie,
  requireAuth
} = require('./lib/auth');

const { polishStudentText, FRIENDLY_AI_NAP_MESSAGE } = require('./lib/ai');
const { fetchPublications, fetchGithubRepos } = require('./lib/importers');

const app = express();
const PORT = process.env.PORT || 3000;

// Needed behind Vercel's HTTPS reverse proxy
app.set('trust proxy', 1);

// Parse JSON and form bodies (2 MB allows a < 1 MB base64 profile photo)
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// Friendly error if request body exceeds 2 MB (e.g. photo > 1 MB)
app.use((err, req, res, next) => {
  if (err && (err.type === 'entity.too.large' || err.status === 413)) {
    return res.status(413).json({
      error: 'Oops, your profile photo must be smaller than 1 MB 🌸'
    });
  }
  return next(err);
});

// Serve static files (CSS, client JS, logo & favicon) from /public
app.use(express.static(path.join(__dirname, 'public')));

// Helper to send an HTML page from the /views folder
function sendPage(res, filename) {
  res.setHeader('Cache-Control', 'no-cache');
  return res.sendFile(path.join(__dirname, 'views', filename));
}

// Helper for private pages: redirect guests cleanly to /login
async function requirePageAuth(req, res, next) {
  try {
    const user = await getSession(req);
    if (!user) {
      const nextPath = encodeURIComponent(req.originalUrl || '/dashboard');
      return res.redirect(`/login?next=${nextPath}&reason=auth`);
    }
    req.authUser = user;
    return next();
  } catch (_) {
    const nextPath = encodeURIComponent(req.originalUrl || '/dashboard');
    return res.redirect(`/login?next=${nextPath}&reason=auth`);
  }
}

// Helper for admin API routes: always check admins table in Neon DB
async function requireAdminApi(req, res, next) {
  try {
    const user = await getSession(req);
    if (!user) {
      return res.status(401).json({ error: 'Please log in to access the admin panel 🌸' });
    }
    const admin = await isAdminEmail(user.email);
    if (!admin) {
      return res.status(403).json({ error: 'Access denied: this area is for Eloria admins only 🛡️' });
    }
    req.authUser = { ...user, isAdmin: true };
    return next();
  } catch (err) {
    console.error('Admin auth check error:', err.message);
    return res.status(500).json({ error: 'Server problem while verifying admin access 🌸' });
  }
}

// Helper for /admin page: redirect guests to /login, show friendly 403 to non-admins
async function requireAdminPage(req, res, next) {
  try {
    const user = await getSession(req);
    if (!user) {
      const nextPath = encodeURIComponent(req.originalUrl || '/admin');
      return res.redirect(`/login?next=${nextPath}&reason=auth`);
    }
    const admin = await isAdminEmail(user.email);
    if (!admin) {
      res.setHeader('Cache-Control', 'no-cache');
      return res.status(403).sendFile(path.join(__dirname, 'views', '403.html'));
    }
    req.authUser = { ...user, isAdmin: true };
    return next();
  } catch (err) {
    console.error('Admin page auth check error:', err.message);
    res.setHeader('Cache-Control', 'no-cache');
    return res.status(500).sendFile(path.join(__dirname, 'views', '403.html'));
  }
}

// Sample portfolio data (Eman Khalid) — used for the public demo link
const samplePortfolio = {
  slug: 'eman-khalid',
  template: 'blossom',
  published: true,
  fullName: 'Eman Khalid',
  tagline: 'BS Computer Science Student & Creative Frontend Builder',
  bio: 'Final-year Computer Science student passionate about building warm, accessible web apps and human-centered interfaces. Always learning, creating, and turning campus ideas into real digital products.',
  email: 'eman.khalid@student.edu',
  photo: '',
  links: [
    { platform: 'github', label: 'GitHub', url: 'https://github.com/eman-khalid' },
    { platform: 'linkedin', label: 'LinkedIn', url: 'https://linkedin.com/in/eman-khalid' },
    { platform: 'scholar', label: 'Google Scholar', url: 'https://scholar.google.com' },
    { platform: 'orcid', label: 'ORCID', url: 'https://orcid.org/0000-0002-1825-0097' }
  ],
  publications: [
    {
      title: 'Accessible Campus Web Interfaces: A Student-Centered Usability Study',
      authors: 'Eman Khalid, Dr. Sara Ahmed',
      year: '2025',
      journal: 'Journal of Student Computing & HCI',
      doi: '',
      url: 'https://orcid.org/0000-0002-1825-0097',
      source: 'manual'
    }
  ],
  education: [
    {
      degree: 'BS Computer Science',
      institute: 'National University of Sciences & Technology (NUST)',
      dates: '2022 – 2026'
    },
    {
      degree: 'FSc Pre-Engineering (Distinction)',
      institute: 'Kinnaird College for Women',
      dates: '2020 – 2022'
    }
  ],
  skills: [
    'HTML & CSS',
    'JavaScript',
    'Node.js & Express',
    'React',
    'Python',
    'UI/UX Design',
    'Figma',
    'Git & GitHub'
  ],
  projects: [
    {
      title: 'BloomStudy — Smart Semester Planner',
      description: 'Designed and built a calm study tracker that helps university students organize assignments, exam countdowns, and Pomodoro focus sessions in one cozy dashboard.',
      tools: 'HTML, CSS, JavaScript, Node.js',
      link: 'https://github.com/eman-khalid/bloomstudy'
    },
    {
      title: 'CampusReads — Book Exchange App',
      description: 'Created a peer-to-peer textbook sharing web app for students to swap course notes and gently used textbooks across departments with instant search.',
      tools: 'Express, JavaScript, Figma, CSS Grid',
      link: 'https://github.com/eman-khalid/campusreads'
    },
    {
      title: 'AuraWeather — Pastel Forecast Widget',
      description: 'A responsive weather web app featuring soft mood-based color themes, daily study-walk tips, and accessible keyboard navigation.',
      tools: 'JavaScript, REST APIs, Responsive CSS',
      link: ''
    }
  ],
  experience: [
    {
      role: 'Frontend Web Intern',
      organization: 'PixelPetal Studio',
      dates: 'Jun 2025 – Aug 2025',
      description: 'Collaborated with designers to build responsive landing pages and interactive UI components for 3 student startup clients.'
    },
    {
      role: 'Design & Web Lead',
      organization: 'Women in Computing Society',
      dates: 'Sep 2024 – Present',
      description: 'Organized beginner-friendly HTML/CSS workshops for 120+ freshmen and maintained the society event website.'
    }
  ]
};

// -------------------- AUTH API ROUTES (Neon Auth) --------------------

app.get('/api/auth/me', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const user = await getSession(req);
    if (!user) {
      return res.json({ authenticated: false, user: null });
    }
    const isAdmin = await isAdminEmail(user.email).catch(() => false);
    return res.json({
      authenticated: true,
      user: {
        id: user.id,
        name: user.name,
        isAdmin
      }
    });
  } catch (_) {
    return res.json({ authenticated: false, user: null });
  }
});

app.post('/api/auth/signup', async (req, res) => {
  try {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!name) {
      return res.status(400).json({ error: 'Oops, please fill in your name 🌸' });
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Oops, please enter a valid email address 🌸' });
    }
    if (!password || password.length < 8) {
      return res.status(400).json({ error: 'Oops, please choose a password with at least 8 characters 🌸' });
    }

    const { user, sessionCookie } = await signUpWithEmail({ name, email, password });
    if (!sessionCookie || !user) {
      return res.status(500).json({ error: 'Your account was created, but we had trouble starting your session. Please try logging in 🌸' });
    }

    const isAdmin = await isAdminEmail(user.email).catch(() => false);
    setSessionCookie(req, res, sessionCookie);
    return res.status(201).json({
      message: 'Welcome to Eloria! Account created 💖',
      user: { id: user.id, name: user.name, isAdmin }
    });
  } catch (err) {
    const status = err.status || 500;
    return res.status(status).json({
      error: err.status ? err.message : 'Server problem: something went wrong while signing up. Please try again 🌸'
    });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      return res.status(400).json({ error: 'Oops, please enter both your email and password 🌸' });
    }

    const { user, sessionCookie } = await signInWithEmail({ email, password });
    if (!sessionCookie || !user) {
      return res.status(500).json({ error: 'Server problem: login succeeded but session could not be created. Please try again 🌸' });
    }

    const isAdmin = await isAdminEmail(user.email).catch(() => false);
    setSessionCookie(req, res, sessionCookie);
    return res.json({
      message: 'Welcome back! 🌸',
      user: { id: user.id, name: user.name, isAdmin }
    });
  } catch (err) {
    const status = err.status || 500;
    return res.status(status).json({
      error: err.status ? err.message : 'Server problem: we couldn\'t log you in right now. Please try again 🌸'
    });
  }
});

app.post('/api/auth/logout', async (req, res) => {
  await signOutSession(req);
  clearSessionCookie(req, res);
  return res.json({ ok: true, message: 'Signed out! See you soon 🌸' });
});

// -------------------- AI WRITING HELPER ROUTE (Groq) --------------------

app.post('/api/ai/polish', requireAuth, async (req, res) => {
  try {
    const rawKind = req.body?.kind;
    const kind = rawKind === 'project' ? 'project' : (rawKind === 'publication' ? 'publication' : 'bio');
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    const projectTitle = typeof req.body?.projectTitle === 'string'
      ? req.body.projectTitle.trim().slice(0, 200)
      : '';

    if (!text) {
      const promptMsg = kind === 'project'
        ? 'Oops, please write a short project description first before polishing 🌸'
        : 'Oops, please write a short bio first before polishing 🌸';
      return res.status(400).json({ error: promptMsg });
    }

    const safeText = text.slice(0, 1500);
    const suggestion = await polishStudentText({ text: safeText, kind, projectTitle });
    return res.json({ suggestion });
  } catch (err) {
    const status = err.status || 503;
    return res.status(status).json({
      error: err.status === 400 ? err.message : FRIENDLY_AI_NAP_MESSAGE
    });
  }
});

// -------------------- IMPORT ROUTES (ORCID / Crossref / GitHub) --------------------

app.post('/api/import/publications', requireAuth, async (req, res) => {
  try {
    const orcid = typeof req.body?.orcid === 'string' ? req.body.orcid.trim() : '';
    const dois = typeof req.body?.dois === 'string' ? req.body.dois.trim() : '';
    const publications = await fetchPublications({ orcid, dois });
    return res.json({ publications });
  } catch (err) {
    const status = err.status || 502;
    return res.status(status).json({
      error: err.status ? err.message : 'We couldn\'t fetch publications right now — you can still add them manually below 🌸'
    });
  }
});

app.post('/api/import/github', requireAuth, async (req, res) => {
  try {
    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const result = await fetchGithubRepos(username);
    return res.json(result);
  } catch (err) {
    const status = err.status || 502;
    return res.status(status).json({
      error: err.status ? err.message : 'We couldn\'t reach GitHub right now — you can still add your projects manually below 🌸'
    });
  }
});

// -------------------- PORTFOLIO API ROUTES (Neon DB) --------------------

// Sample portfolio data (public demo)
app.get('/api/sample-portfolio', (req, res) => {
  res.json(samplePortfolio);
});

// Get the logged-in student's OWN portfolio
app.get('/api/portfolio', requireAuth, async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const portfolio = await getPortfolioByUserId(req.authUser.id);
    return res.json({
      exists: Boolean(portfolio),
      portfolio,
      user: req.authUser
    });
  } catch (err) {
    console.error('Error loading portfolio:', err.message);
    return res.status(500).json({ error: 'Oops, we had trouble loading your portfolio. Please refresh 🌸' });
  }
});

// Save (create or update) the logged-in student's OWN portfolio
async function handleSavePortfolio(req, res) {
  try {
    const portfolio = await upsertPortfolio(req.authUser.id, req.body || {});
    return res.json({
      message: 'Saved! 💖',
      portfolio
    });
  } catch (err) {
    const status = err.status || 500;
    if (status >= 500) {
      console.error('Error saving portfolio:', err.message);
    }
    return res.status(status).json({
      error: err.status ? err.message : 'Oops, we couldn\'t save your portfolio right now. Please try again 🌸'
    });
  }
}

app.put('/api/portfolio', requireAuth, handleSavePortfolio);
app.post('/api/portfolio', requireAuth, handleSavePortfolio);

// Update only the logged-in student's template choice
app.patch('/api/portfolio/template', requireAuth, async (req, res) => {
  try {
    const template = typeof req.body?.template === 'string' ? req.body.template.trim() : '';
    const updated = await updatePortfolioTemplate(req.authUser.id, template);
    if (!updated) {
      return res.status(404).json({
        error: 'Let\'s fill in your story first so we can save your template 🌸',
        needsPortfolio: true
      });
    }
    return res.json({
      message: 'Saved! 💖',
      portfolio: updated
    });
  } catch (err) {
    const status = err.status || 500;
    return res.status(status).json({
      error: err.status ? err.message : 'Oops, couldn\'t update your template right now 🌸'
    });
  }
});

// Publish or unpublish the logged-in student's OWN portfolio (with optional link name)
app.patch('/api/portfolio/publish', requireAuth, async (req, res) => {
  try {
    const published = Boolean(req.body?.published);
    const requestedSlug = req.body?.slug !== undefined ? String(req.body.slug) : undefined;
    const updated = await updatePortfolioPublished(req.authUser.id, published, requestedSlug);
    if (!updated) {
      return res.status(404).json({
        error: 'Please save your portfolio details before publishing 🌸',
        needsPortfolio: true
      });
    }
    return res.json({
      message: published ? 'Your Portfolio Is Live! 🎉' : 'Portfolio moved back to draft 🌸',
      portfolio: updated
    });
  } catch (err) {
    const status = err.status || 500;
    return res.status(status).json({
      error: err.status ? err.message : 'Oops, couldn\'t update publish status right now 🌸'
    });
  }
});

// Public portfolio lookup by link name (slug)
app.get('/api/public/portfolio/:slug', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const requestedSlug = slugify(req.params.slug);
    if (!requestedSlug) {
      return res.status(404).json({ error: 'Oops! This portfolio fluttered away 🦋' });
    }

    const record = await getPortfolioRecordBySlug(requestedSlug);
    if (record) {
      const sessionUser = await getSession(req);
      const isOwner = Boolean(sessionUser && sessionUser.id === record.ownerUserId);

      // Unpublished portfolios are strictly visible ONLY to their owner
      if (!record.portfolio.published && !isOwner) {
        return res.status(404).json({ error: 'Oops! This portfolio isn\'t published yet or fluttered away 🦋' });
      }

      return res.json({
        portfolio: record.portfolio,
        isSample: false,
        isOwner
      });
    }

    // Keep the built-in Eman Khalid sample portfolio working as a live demo
    if (requestedSlug === 'eman-khalid') {
      return res.json({
        portfolio: samplePortfolio,
        isSample: true,
        isOwner: false
      });
    }

    return res.status(404).json({ error: 'Oops! This portfolio fluttered away 🦋' });
  } catch (err) {
    console.error('Error loading public portfolio:', err.message);
    return res.status(500).json({ error: 'Oops, we couldn\'t load this portfolio right now 🌸' });
  }
});

// -------------------- ADMIN API ROUTES (Protected by admins table) --------------------

app.get('/api/admin/overview', requireAdminApi, async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const data = await getAdminDashboardData();
    return res.json(data);
  } catch (err) {
    console.error('Admin overview error:', err.message);
    return res.status(500).json({ error: 'Server problem while loading admin overview 🌸' });
  }
});

app.patch('/api/admin/portfolios/:id/publish', requireAdminApi, async (req, res) => {
  try {
    const published = Boolean(req.body?.published);
    const updated = await adminSetPortfolioPublished(req.params.id, published);
    if (!updated) {
      return res.status(404).json({ error: 'Portfolio not found 🌸' });
    }
    return res.json({
      message: published ? 'Portfolio published! 🎉' : 'Portfolio moved to draft 🌸',
      portfolio: updated
    });
  } catch (err) {
    console.error('Admin publish error:', err.message);
    return res.status(500).json({ error: 'Server problem while updating portfolio status 🌸' });
  }
});

app.delete('/api/admin/portfolios/:id', requireAdminApi, async (req, res) => {
  try {
    const deleted = await adminDeletePortfolio(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: 'Portfolio not found 🌸' });
    }
    return res.json({
      message: `Deleted "${deleted.full_name}" portfolio 🌸`,
      deletedId: deleted.id
    });
  } catch (err) {
    console.error('Admin delete error:', err.message);
    return res.status(500).json({ error: 'Server problem while deleting portfolio 🌸' });
  }
});

// -------------------- PAGE ROUTES --------------------
// 1. Home page
app.get('/', (req, res) => sendPage(res, 'index.html'));

// 2. Log in / Sign up page
app.get('/login', (req, res) => sendPage(res, 'login.html'));
app.get('/signup', (req, res) => sendPage(res, 'login.html'));

// 3. Create Portfolio page (requires login)
app.get('/create', requirePageAuth, (req, res) => sendPage(res, 'create.html'));

// 4. Choose Template page (guests can browse, logged-in students save to DB)
app.get('/templates', (req, res) => sendPage(res, 'templates.html'));

// 5. Preview page (requires login)
app.get('/preview', requirePageAuth, (req, res) => sendPage(res, 'preview.html'));

// 6. My Portfolio page / Dashboard (requires login)
app.get('/dashboard', requirePageAuth, (req, res) => sendPage(res, 'dashboard.html'));
app.get('/my-portfolio', requirePageAuth, (req, res) => sendPage(res, 'dashboard.html'));

// 6b. Admin Panel (requires login + email in admins table)
app.get('/admin', requireAdminPage, (req, res) => sendPage(res, 'admin.html'));

// 7. Public Portfolio page (shareable link)
app.get('/portfolio', (req, res) => res.redirect('/p/eman-khalid'));
app.get('/p/:slug', (req, res) => sendPage(res, 'portfolio.html'));

// 8. Cute 404 page (catches any route that doesn't exist)
app.use((req, res) => {
  res.status(404).sendFile(path.join(__dirname, 'views', '404.html'));
});

// Start the server only when running locally (not when imported by Vercel)
if (require.main === module) {
  ensurePortfoliosTable()
    .then(() => {
      console.log('💖 Connected to Neon database (portfolios table ready)');
    })
    .catch((err) => {
      console.warn('⚠️ Could not initialize database on startup:', err.message);
    });

  app.listen(PORT, () => {
    console.log(`🌸 Eloria is blooming at http://localhost:${PORT}`);
  });
}

module.exports = app;
