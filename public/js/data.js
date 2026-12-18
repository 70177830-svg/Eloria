// ============================================================
// Eloria — Shared Client-Side API Helpers, Auth Sync & Renderer
// Connects every page to Neon Auth & Neon PostgreSQL via
// Eloria's Express API routes (no localStorage data leaks).
// ============================================================

// Clear any legacy localStorage demo key so student data never mixes
try {
  localStorage.removeItem('eloria_portfolio_v1');
} catch (_) {}

// Built-in sample portfolio (Eman Khalid) — used ONLY when a student
// explicitly clicks "Fill with Sample Data" or views /p/eman-khalid
const DEFAULT_PORTFOLIO = {
  slug: 'eman-khalid',
  template: 'blossom', // 'blossom' | 'lavender' | 'petal' | 'executive' | 'midnight' | 'studio'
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

const TEMPLATE_INFO = {
  blossom: {
    id: 'blossom',
    group: 'basic',
    name: 'Blossom 🌸',
    shortDesc: 'Soft and classic',
    description: 'Centered blush hero, rose-tinted cards, and delicate floral warmth for a memorable first impression.'
  },
  lavender: {
    id: 'lavender',
    group: 'basic',
    name: 'Lavender Dream 💜',
    shortDesc: 'Modern two-column',
    description: 'A dreamy lavender sidebar for your intro, education, and skills paired with a spacious project showcase.'
  },
  petal: {
    id: 'petal',
    group: 'basic',
    name: 'Petal Minimal 🤍',
    shortDesc: 'Clean and simple',
    description: 'Airy cream-white stationery elegance with generous breathing room and refined typography.'
  },
  executive: {
    id: 'executive',
    group: 'professional',
    name: 'Executive 💼',
    shortDesc: 'Corporate & Academic CV',
    description: 'Crisp white and deep navy with serif headings, structured CV layout, and prominent publications.'
  },
  midnight: {
    id: 'midnight',
    group: 'professional',
    name: 'Midnight 🌙',
    shortDesc: 'Dark Developer Focus',
    description: 'Sleek dark-mode layout with modern sans-serif typography and a project-first showcase for tech roles.'
  },
  studio: {
    id: 'studio',
    group: 'professional',
    name: 'Studio 🧩',
    shortDesc: 'Bento-Grid Creative',
    description: 'Trending bento-grid cards in crisp neutrals with one sharp accent — built for designers and creatives.'
  }
};

const LINK_PLATFORMS = {
  scholar: { label: 'Google Scholar', emoji: '🎓' },
  orcid: { label: 'ORCID', emoji: '🧬' },
  linkedin: { label: 'LinkedIn', emoji: '💼' },
  github: { label: 'GitHub', emoji: '💻' },
  instagram: { label: 'Instagram', emoji: '📸' },
  facebook: { label: 'Facebook', emoji: '📘' },
  youtube: { label: 'YouTube', emoji: '▶️' },
  website: { label: 'Website', emoji: '🌐' },
  other: { label: 'Link', emoji: '🔗' }
};

function detectPlatformFromUrl(url) {
  const lower = String(url || '').toLowerCase();
  if (lower.includes('scholar.google.')) return 'scholar';
  if (lower.includes('orcid.org')) return 'orcid';
  if (lower.includes('linkedin.com')) return 'linkedin';
  if (lower.includes('github.com')) return 'github';
  if (lower.includes('instagram.com')) return 'instagram';
  if (lower.includes('facebook.com') || lower.includes('fb.com')) return 'facebook';
  if (lower.includes('youtube.com') || lower.includes('youtu.be')) return 'youtube';
  return 'website';
}

function getPlatformIconSvg(platform) {
  switch (platform) {
    case 'github':
      return '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M12 2C6.48 2 2 6.58 2 12.26c0 4.53 2.87 8.37 6.84 9.73.5.09.68-.22.68-.49 0-.24-.01-.88-.01-1.73-2.78.62-3.37-1.37-3.37-1.37-.45-1.18-1.11-1.49-1.11-1.49-.91-.64.07-.63.07-.63 1 .07 1.53 1.06 1.53 1.06.9 1.57 2.35 1.12 2.92.85.09-.67.35-1.12.63-1.38-2.22-.26-4.56-1.14-4.56-5.08 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.3.1-2.71 0 0 .84-.28 2.75 1.05A9.38 9.38 0 0 1 12 6.84c.85 0 1.71.12 2.51.35 1.91-1.33 2.75-1.05 2.75-1.05.55 1.41.2 2.45.1 2.71.64.72 1.03 1.63 1.03 2.75 0 3.95-2.34 4.82-4.57 5.07.36.32.68.94.68 1.9 0 1.37-.01 2.48-.01 2.82 0 .27.18.59.69.49A10.03 10.03 0 0 0 22 12.26C22 6.58 17.52 2 12 2Z"/></svg>';
    case 'linkedin':
      return '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77Z"/></svg>';
    case 'scholar':
      return '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M12 3 1 9l11 6 9-4.91V17h2V9L12 3Zm-7 9.18V16c0 2.21 3.13 4 7 4s7-1.79 7-4v-3.82l-7 3.82-7-3.82Z"/></svg>';
    case 'orcid':
      return '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm-3.65 14.5H6.9V8.8h1.45Zm-.72-8.7a.9.9 0 1 1 .9-.9.9.9 0 0 1-.9.9Zm5.52 8.7h-2.8V8.8h2.8a3.85 3.85 0 0 1 0 7.7Zm-.12-6.35h-1.23v5h1.23a2.5 2.5 0 0 0 0-5Z"/></svg>';
    case 'instagram':
      return '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2m-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6m9.65 1.5a1.25 1.25 0 0 1 1.25 1.25A1.25 1.25 0 0 1 17.25 8 1.25 1.25 0 0 1 16 6.75a1.25 1.25 0 0 1 1.25-1.25M12 7a5 5 0 0 1 5 5 5 5 0 0 1-5 5 5 5 0 0 1-5-5 5 5 0 0 1 5-5m0 2a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3Z"/></svg>';
    case 'facebook':
      return '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M12 2.04c-5.5 0-10 4.49-10 10.02 0 5 3.66 9.15 8.44 9.9v-7H7.9v-2.9h2.54V9.85c0-2.51 1.49-3.89 3.78-3.89 1.09 0 2.23.19 2.23.19v2.47h-1.26c-1.24 0-1.63.77-1.63 1.56v1.88h2.78l-.45 2.9h-2.33v7a10 10 0 0 0 8.44-9.9c0-5.53-4.5-10.02-10-10.02Z"/></svg>';
    case 'youtube':
      return '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M21.58 7.19a2.51 2.51 0 0 0-1.77-1.77C18.25 5 12 5 12 5s-6.25 0-7.81.42a2.51 2.51 0 0 0-1.77 1.77A26 26 0 0 0 2 12a26 26 0 0 0 .42 4.81 2.51 2.51 0 0 0 1.77 1.77C5.75 19 12 19 12 19s6.25 0 7.81-.42a2.51 2.51 0 0 0 1.77-1.77A26 26 0 0 0 22 12a26 26 0 0 0-.42-4.81ZM10 15V9l5.2 3L10 15Z"/></svg>';
    default:
      return '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10Z"/></svg>';
  }
}

function sanitizeClientUrl(url) {
  const trimmed = String(url || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch (_) {}
  return '';
}

// Create a clean blank starting state for a new student
function createEmptyPortfolio(defaultName = '') {
  const preferredTpl = (() => {
    try {
      const t = sessionStorage.getItem('eloria_preferred_template');
      return TEMPLATE_INFO[t] ? t : 'blossom';
    } catch (_) {
      return 'blossom';
    }
  })();

  return {
    slug: defaultName ? slugify(defaultName) : '',
    template: preferredTpl,
    published: false,
    fullName: defaultName || '',
    tagline: '',
    bio: '',
    email: '',
    photo: '',
    links: [],
    publications: [],
    education: [{ degree: '', institute: '', dates: '' }],
    skills: [],
    projects: [{ title: '', description: '', tools: '', link: '' }],
    experience: []
  };
}

// Safely escape text before inserting into HTML
function escapeHtml(text) {
  if (!text) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Create a clean URL slug from a student's name (e.g. "Eman Khalid" -> "eman-khalid")
function slugify(name) {
  return String(name || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

// Get initials for the cute circular avatar when no photo is uploaded
function getInitials(name) {
  const cleaned = String(name || '').trim();
  if (!cleaned) return '🌸';
  const parts = cleaned.split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

// Build the full shareable portfolio URL
function getShareUrl(portfolio) {
  const slug = portfolio?.slug || slugify(portfolio?.fullName || 'eman-khalid') || 'eman-khalid';
  return `${window.location.origin}/p/${slug}`;
}

// ============================================================
// API Helpers (Neon Auth + Neon Database)
// ============================================================

async function apiRequest(url, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(url, {
    credentials: 'same-origin',
    cache: 'no-store',
    ...options,
    headers
  });

  const data = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, data };
}

async function fetchAuthStatus() {
  try {
    const res = await apiRequest('/api/auth/me');
    if (res.ok && res.data?.authenticated && res.data?.user) {
      return res.data.user;
    }
  } catch (_) {}
  return null;
}

let isLoggingOut = false;

async function logoutUser(triggerEl) {
  if (isLoggingOut) return;
  isLoggingOut = true;
  if (triggerEl && triggerEl instanceof HTMLElement) {
    triggerEl.disabled = true;
    triggerEl.textContent = 'Logging out… 🌸';
  }
  try {
    await apiRequest('/api/auth/logout', { method: 'POST' });
    sessionStorage.removeItem('eloria_preferred_template');
  } catch (_) {}
  showToast('Signed out! See you soon 🌸');
  setTimeout(() => {
    window.location.href = '/';
  }, 450);
}

function bindLogoutButtons(root = document) {
  root.querySelectorAll('.nav-logout-btn, .mobile-logout-btn').forEach((btn) => {
    if (btn.dataset.logoutBound === 'true') return;
    btn.dataset.logoutBound = 'true';
    btn.addEventListener('click', () => logoutUser(btn));
  });
}

async function fetchMyPortfolio() {
  return apiRequest('/api/portfolio');
}

async function saveMyPortfolio(payload) {
  return apiRequest('/api/portfolio', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

async function updateMyTemplate(template) {
  return apiRequest('/api/portfolio/template', {
    method: 'PATCH',
    body: JSON.stringify({ template })
  });
}

async function updateMyPublishStatus(published, slug) {
  const body = { published: Boolean(published) };
  if (slug !== undefined) body.slug = slug;
  return apiRequest('/api/portfolio/publish', {
    method: 'PATCH',
    body: JSON.stringify(body)
  });
}

async function fetchPublicPortfolio(slug) {
  return apiRequest(`/api/public/portfolio/${encodeURIComponent(slug)}`);
}

async function polishWithAI({ text, kind = 'bio', projectTitle = '' }) {
  return apiRequest('/api/ai/polish', {
    method: 'POST',
    body: JSON.stringify({ text, kind, projectTitle })
  });
}

async function importPublications({ orcid = '', dois = '' }) {
  return apiRequest('/api/import/publications', {
    method: 'POST',
    body: JSON.stringify({ orcid, dois })
  });
}

async function importGithubRepos(username) {
  return apiRequest('/api/import/github', {
    method: 'POST',
    body: JSON.stringify({ username })
  });
}

// ============================================================
// UI Feedback Helpers (Toasts, Inline Alerts, Copy Link)
// ============================================================

function showToast(message) {
  let toast = document.getElementById('eloria-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'eloria-toast';
    toast.className = 'toast';
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(window.__eloriaToastTimer);
  window.__eloriaToastTimer = setTimeout(() => {
    toast.classList.remove('show');
  }, 2800);
}

function setBannerMessage(el, type, message) {
  if (!el) return;
  if (!message) {
    el.className = 'alert-banner';
    el.textContent = '';
    return;
  }
  el.className = `alert-banner alert-${type} visible`;
  el.textContent = message;
}

function copyShareLink(buttonEl, customUrl) {
  const url = customUrl || window.location.href;

  const finishCopy = () => {
    if (buttonEl) {
      const originalText = buttonEl.dataset.originalText || buttonEl.textContent;
      buttonEl.dataset.originalText = originalText;
      buttonEl.textContent = 'Copied! 💖';
      setTimeout(() => {
        buttonEl.textContent = originalText;
      }, 2200);
    }
    showToast('Portfolio link copied to clipboard! 💖');
  };

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(finishCopy).catch(() => {
      fallbackCopy(url);
      finishCopy();
    });
  } else {
    fallbackCopy(url);
    finishCopy();
  }
}

function fallbackCopy(text) {
  const input = document.createElement('textarea');
  input.value = text;
  input.style.position = 'fixed';
  input.style.opacity = '0';
  document.body.appendChild(input);
  input.select();
  try { document.execCommand('copy'); } catch (_) {}
  document.body.removeChild(input);
}

// ============================================================
// Navbar Auth Sync & Mobile Menu (runs automatically on every page)
// ============================================================

async function syncNavbarAuth() {
  const navActions = document.querySelector('.nav-actions');
  const mobileMenu = document.getElementById('mobile-menu');
  if (!navActions && !mobileMenu) return;

  const user = await fetchAuthStatus();
  if (!user) return;

  const isDash = window.location.pathname === '/dashboard' || window.location.pathname === '/my-portfolio';
  const isAdminPage = window.location.pathname === '/admin';
  const adminNavLink = user.isAdmin
    ? `<a href="/admin" class="nav-link ${isAdminPage ? 'active' : ''}">Admin Panel 🛡️</a>`
    : '';

  if (navActions) {
    navActions.innerHTML = `
      ${adminNavLink}
      <a href="/dashboard" class="nav-link ${isDash ? 'active' : ''}">My Portfolio 🌸</a>
      <button type="button" class="btn btn-secondary btn-sm nav-logout-btn">Log Out</button>
    `;
    bindLogoutButtons(navActions);
  }

  if (mobileMenu) {
    const loginLink = mobileMenu.querySelector('a[href="/login"]');
    if (loginLink) {
      loginLink.href = '/dashboard';
      loginLink.textContent = 'My Portfolio 🌸';
    }
    if (user.isAdmin && !mobileMenu.querySelector('a[href="/admin"]')) {
      const adminLink = document.createElement('a');
      adminLink.href = '/admin';
      adminLink.textContent = 'Admin Panel 🛡️';
      if (isAdminPage) adminLink.classList.add('active');
      mobileMenu.insertBefore(adminLink, mobileMenu.querySelector('.mobile-logout-btn') || null);
    }
    const createLink = mobileMenu.querySelector('a[href="/create"]');
    if (createLink) {
      createLink.remove();
    }
    if (!mobileMenu.querySelector('.mobile-logout-btn')) {
      const logoutBtn = document.createElement('button');
      logoutBtn.type = 'button';
      logoutBtn.className = 'btn btn-secondary mobile-logout-btn';
      logoutBtn.textContent = 'Log Out';
      mobileMenu.appendChild(logoutBtn);
    }
    bindLogoutButtons(mobileMenu);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const toggleBtn = document.getElementById('mobile-menu-toggle');
  const mobileMenu = document.getElementById('mobile-menu');
  if (toggleBtn && mobileMenu) {
    toggleBtn.addEventListener('click', () => {
      const isOpen = mobileMenu.classList.toggle('open');
      toggleBtn.setAttribute('aria-expanded', String(isOpen));
      toggleBtn.textContent = isOpen ? '✕' : '☰';
    });
  }

  bindLogoutButtons();
  syncNavbarAuth();
});

// ============================================================
// Portfolio Renderer — renders all 6 templates:
//   Basic: Blossom, Lavender Dream, Petal Minimal
//   Professional: Executive, Midnight, Studio
// ============================================================
function renderPortfolioHTML(portfolio, templateOverride) {
  const tpl = TEMPLATE_INFO[templateOverride] ? templateOverride : (TEMPLATE_INFO[portfolio.template] ? portfolio.template : 'blossom');
  const isPro = TEMPLATE_INFO[tpl]?.group === 'professional';
  const initials = getInitials(portfolio.fullName);
  const avatarHtml = portfolio.photo
    ? `<div class="pf-avatar"><img src="${escapeHtml(portfolio.photo)}" alt="${escapeHtml(portfolio.fullName)}"></div>`
    : `<div class="pf-avatar">${escapeHtml(initials)}</div>`;

  const emailHtml = portfolio.email
    ? `<a class="pf-contact-pill" href="mailto:${escapeHtml(portfolio.email)}">${isPro ? '' : '💌 '}${escapeHtml(portfolio.email)}</a>`
    : '';

  const validLinks = (portfolio.links || [])
    .map((item) => {
      const safeUrl = sanitizeClientUrl(item?.url);
      if (!safeUrl) return null;
      const platform = item?.platform && LINK_PLATFORMS[item.platform]
        ? item.platform
        : detectPlatformFromUrl(safeUrl);
      const label = (item?.label || '').trim() || LINK_PLATFORMS[platform]?.label || 'Link';
      return { platform, label, url: safeUrl };
    })
    .filter(Boolean);

  const linksHtml = validLinks.length
    ? `
      <div class="pf-links-grid">
        ${validLinks.map((lk) => `
          <a class="pf-link-card pf-link-${escapeHtml(lk.platform)}" href="${escapeHtml(lk.url)}" target="_blank" rel="noopener noreferrer">
            <span class="pf-link-icon">${getPlatformIconSvg(lk.platform)}</span>
            <span class="pf-link-label">${escapeHtml(lk.label)}</span>
          </a>
        `).join('')}
      </div>
    `
    : '';

  const validPubs = (portfolio.publications || []).filter((pb) => pb && (pb.title || pb.authors || pb.doi || pb.url));
  const publicationsHtml = validPubs.length
    ? validPubs.map((pb) => {
        const pubUrl = sanitizeClientUrl(pb.url) || (pb.doi ? sanitizeClientUrl(`https://doi.org/${pb.doi}`) : '');
        const metaParts = [pb.authors, pb.journal].filter(Boolean).map(escapeHtml).join(' · ');
        return `
          <article class="pf-pub-card">
            <div class="pf-entry-top">
              <h3 class="pf-pub-title">${escapeHtml(pb.title || 'Untitled Publication')}</h3>
              ${pb.year ? `<span class="pf-entry-date">${escapeHtml(pb.year)}</span>` : ''}
            </div>
            ${metaParts ? `<p class="pf-pub-meta">${metaParts}</p>` : ''}
            <div class="pf-pub-footer">
              ${pb.doi ? `<span class="pf-pub-doi">DOI: ${escapeHtml(pb.doi)}</span>` : ''}
              ${pubUrl ? `<a class="pf-project-link" href="${escapeHtml(pubUrl)}" target="_blank" rel="noopener noreferrer">${isPro ? 'View Paper →' : 'Read Paper 🔗'}</a>` : ''}
            </div>
          </article>
        `;
      }).join('')
    : '';

  const skillsHtml = (portfolio.skills || [])
    .filter(Boolean)
    .map(skill => `<span class="pf-skill">${escapeHtml(skill)}</span>`)
    .join('');

  const educationHtml = (portfolio.education || [])
    .filter(ed => ed.degree || ed.institute)
    .map(ed => `
      <div class="pf-entry-card">
        <div class="pf-entry-top">
          <div class="pf-entry-title">${escapeHtml(ed.degree)}</div>
          ${ed.dates ? `<span class="pf-entry-date">${escapeHtml(ed.dates)}</span>` : ''}
        </div>
        ${ed.institute ? `<div class="pf-entry-org">${escapeHtml(ed.institute)}</div>` : ''}
      </div>
    `)
    .join('');

  const projectsHtml = (portfolio.projects || [])
    .filter(pr => pr.title || pr.description)
    .map(pr => {
      const projUrl = sanitizeClientUrl(pr.link);
      return `
        <article class="pf-project-card">
          <h3 class="pf-project-title">${escapeHtml(pr.title)}</h3>
          ${pr.description ? `<p class="pf-project-desc">${escapeHtml(pr.description)}</p>` : ''}
          ${pr.tools ? `<div class="pf-project-tools">${isPro ? '' : '✨ '}${escapeHtml(pr.tools)}</div>` : ''}
          ${projUrl ? `<a class="pf-project-link" href="${escapeHtml(projUrl)}" target="_blank" rel="noopener noreferrer">${isPro ? 'View Project →' : 'View Project 🔗'}</a>` : ''}
        </article>
      `;
    })
    .join('');

  const experienceList = (portfolio.experience || []).filter(ex => ex.role || ex.organization);
  const renderExperienceSection = (titleText) => experienceList.length
    ? `
      <section class="pf-section">
        <h2 class="pf-section-title">${titleText}</h2>
        <div class="pf-entry-list">
          ${experienceList.map(ex => `
            <div class="pf-entry-card">
              <div class="pf-entry-top">
                <div class="pf-entry-title">${escapeHtml(ex.role)}</div>
                ${ex.dates ? `<span class="pf-entry-date">${escapeHtml(ex.dates)}</span>` : ''}
              </div>
              ${ex.organization ? `<div class="pf-entry-org">${escapeHtml(ex.organization)}</div>` : ''}
              ${ex.description ? `<p class="pf-entry-desc">${escapeHtml(ex.description)}</p>` : ''}
            </div>
          `).join('')}
        </div>
      </section>
    `
    : '';

  // ---------- Template 4: Executive (White & Deep Navy, CV-style, Publications Prominent) ----------
  if (tpl === 'executive') {
    return `
      <div class="portfolio-canvas tpl-executive">
        <header class="pf-hero">
          <div class="pf-exec-head-left">
            <h1 class="pf-name">${escapeHtml(portfolio.fullName)}</h1>
            ${portfolio.tagline ? `<p class="pf-tagline">${escapeHtml(portfolio.tagline)}</p>` : ''}
            <div class="pf-exec-contact-row">
              ${emailHtml}
            </div>
            ${linksHtml}
          </div>
          ${avatarHtml}
        </header>

        ${portfolio.bio ? `
          <section class="pf-section">
            <h2 class="pf-section-title">Executive Summary</h2>
            <p class="pf-bio">${escapeHtml(portfolio.bio)}</p>
          </section>
        ` : ''}

        ${publicationsHtml ? `
          <section class="pf-section">
            <h2 class="pf-section-title">Publications &amp; Research</h2>
            <div class="pf-pub-list">${publicationsHtml}</div>
          </section>
        ` : ''}

        ${renderExperienceSection('Experience')}

        ${educationHtml ? `
          <section class="pf-section">
            <h2 class="pf-section-title">Education</h2>
            <div class="pf-entry-list">${educationHtml}</div>
          </section>
        ` : ''}

        ${projectsHtml ? `
          <section class="pf-section">
            <h2 class="pf-section-title">Selected Projects</h2>
            <div class="pf-projects-grid">${projectsHtml}</div>
          </section>
        ` : ''}

        ${skillsHtml ? `
          <section class="pf-section">
            <h2 class="pf-section-title">Core Competencies</h2>
            <div class="pf-skills-wrap">${skillsHtml}</div>
          </section>
        ` : ''}
      </div>
    `;
  }

  // ---------- Template 5: Midnight (Dark Theme, Modern Sans, Projects Prominent) ----------
  if (tpl === 'midnight') {
    return `
      <div class="portfolio-canvas tpl-midnight">
        <header class="pf-hero">
          ${avatarHtml}
          <div class="pf-midnight-intro">
            <h1 class="pf-name">${escapeHtml(portfolio.fullName)}</h1>
            ${portfolio.tagline ? `<p class="pf-tagline">${escapeHtml(portfolio.tagline)}</p>` : ''}
            ${portfolio.bio ? `<p class="pf-bio">${escapeHtml(portfolio.bio)}</p>` : ''}
            <div class="pf-midnight-meta">
              ${emailHtml}
              ${linksHtml}
            </div>
          </div>
        </header>

        ${projectsHtml ? `
          <section class="pf-section">
            <h2 class="pf-section-title">Projects</h2>
            <div class="pf-projects-grid">${projectsHtml}</div>
          </section>
        ` : ''}

        ${skillsHtml ? `
          <section class="pf-section">
            <h2 class="pf-section-title">Tech Stack &amp; Skills</h2>
            <div class="pf-skills-wrap">${skillsHtml}</div>
          </section>
        ` : ''}

        ${renderExperienceSection('Experience')}

        ${publicationsHtml ? `
          <section class="pf-section">
            <h2 class="pf-section-title">Publications</h2>
            <div class="pf-pub-list">${publicationsHtml}</div>
          </section>
        ` : ''}

        ${educationHtml ? `
          <section class="pf-section">
            <h2 class="pf-section-title">Education</h2>
            <div class="pf-entry-list">${educationHtml}</div>
          </section>
        ` : ''}
      </div>
    `;
  }

  // ---------- Template 6: Studio (Bento-Grid Layout, Neutral + Crisp Accent) ----------
  if (tpl === 'studio') {
    return `
      <div class="portfolio-canvas tpl-studio">
        <div class="pf-bento-grid">
          <header class="pf-bento-card pf-bento-hero">
            <div class="pf-bento-hero-top">
              ${avatarHtml}
              <div>
                <h1 class="pf-name">${escapeHtml(portfolio.fullName)}</h1>
                ${portfolio.tagline ? `<p class="pf-tagline">${escapeHtml(portfolio.tagline)}</p>` : ''}
              </div>
            </div>
            ${portfolio.bio ? `<p class="pf-bio">${escapeHtml(portfolio.bio)}</p>` : ''}
            <div class="pf-bento-contact">
              ${emailHtml}
              ${linksHtml}
            </div>
          </header>

          ${skillsHtml ? `
            <section class="pf-bento-card pf-bento-skills">
              <h2 class="pf-section-title">Skills</h2>
              <div class="pf-skills-wrap">${skillsHtml}</div>
            </section>
          ` : ''}

          ${educationHtml ? `
            <section class="pf-bento-card pf-bento-edu">
              <h2 class="pf-section-title">Education</h2>
              <div class="pf-entry-list">${educationHtml}</div>
            </section>
          ` : ''}

          ${projectsHtml ? `
            <section class="pf-bento-card pf-bento-wide">
              <h2 class="pf-section-title">Selected Work</h2>
              <div class="pf-projects-grid">${projectsHtml}</div>
            </section>
          ` : ''}

          ${publicationsHtml ? `
            <section class="pf-bento-card pf-bento-wide">
              <h2 class="pf-section-title">Publications</h2>
              <div class="pf-pub-list">${publicationsHtml}</div>
            </section>
          ` : ''}

          ${experienceList.length ? `
            <section class="pf-bento-card pf-bento-wide">
              <h2 class="pf-section-title">Experience</h2>
              <div class="pf-entry-list">
                ${experienceList.map(ex => `
                  <div class="pf-entry-card">
                    <div class="pf-entry-top">
                      <div class="pf-entry-title">${escapeHtml(ex.role)}</div>
                      ${ex.dates ? `<span class="pf-entry-date">${escapeHtml(ex.dates)}</span>` : ''}
                    </div>
                    ${ex.organization ? `<div class="pf-entry-org">${escapeHtml(ex.organization)}</div>` : ''}
                    ${ex.description ? `<p class="pf-entry-desc">${escapeHtml(ex.description)}</p>` : ''}
                  </div>
                `).join('')}
              </div>
            </section>
          ` : ''}
        </div>
      </div>
    `;
  }

  // ---------- Template 2: Lavender Dream (Two-Column) ----------
  if (tpl === 'lavender') {
    return `
      <div class="portfolio-canvas tpl-lavender">
        <aside class="pf-sidebar">
          <div>
            ${avatarHtml}
            <h1 class="pf-name">${escapeHtml(portfolio.fullName)}</h1>
            ${portfolio.tagline ? `<p class="pf-tagline">${escapeHtml(portfolio.tagline)}</p>` : ''}
            ${emailHtml}
            ${linksHtml ? `<div style="margin-top: 14px;">${linksHtml}</div>` : ''}
          </div>

          ${skillsHtml ? `
            <div>
              <h2 class="pf-sidebar-title">Skills 💡</h2>
              <div class="pf-skills-wrap">${skillsHtml}</div>
            </div>
          ` : ''}

          ${educationHtml ? `
            <div>
              <h2 class="pf-sidebar-title">Education 🎓</h2>
              <div class="pf-entry-list">${educationHtml}</div>
            </div>
          ` : ''}
        </aside>

        <div class="pf-main">
          ${portfolio.bio ? `
            <section class="pf-section">
              <h2 class="pf-section-title">About Me 🌷</h2>
              <p class="pf-project-desc" style="font-size: 0.98rem;">${escapeHtml(portfolio.bio)}</p>
            </section>
          ` : ''}

          ${projectsHtml ? `
            <section class="pf-section">
              <h2 class="pf-section-title">Featured Projects 💻</h2>
              <div class="pf-projects-grid">${projectsHtml}</div>
            </section>
          ` : ''}

          ${publicationsHtml ? `
            <section class="pf-section">
              <h2 class="pf-section-title">Publications 📚</h2>
              <div class="pf-pub-list">${publicationsHtml}</div>
            </section>
          ` : ''}

          ${renderExperienceSection('Experience 🌟')}
        </div>
      </div>
    `;
  }

  // ---------- Template 3: Petal Minimal (Clean & Simple) ----------
  if (tpl === 'petal') {
    return `
      <div class="portfolio-canvas tpl-petal">
        <header class="pf-hero">
          ${avatarHtml}
          <div>
            <h1 class="pf-name">${escapeHtml(portfolio.fullName)}</h1>
            ${portfolio.tagline ? `<p class="pf-tagline">${escapeHtml(portfolio.tagline)}</p>` : ''}
            ${emailHtml}
            ${linksHtml ? `<div style="margin-top: 12px;">${linksHtml}</div>` : ''}
          </div>
        </header>

        ${portfolio.bio ? `
          <section class="pf-section">
            <h2 class="pf-section-title">About 🌷</h2>
            <p class="pf-bio">${escapeHtml(portfolio.bio)}</p>
          </section>
        ` : ''}

        ${projectsHtml ? `
          <section class="pf-section">
            <h2 class="pf-section-title">Projects 💻</h2>
            <div class="pf-projects-grid">${projectsHtml}</div>
          </section>
        ` : ''}

        ${publicationsHtml ? `
          <section class="pf-section">
            <h2 class="pf-section-title">Publications 📚</h2>
            <div class="pf-pub-list">${publicationsHtml}</div>
          </section>
        ` : ''}

        ${educationHtml ? `
          <section class="pf-section">
            <h2 class="pf-section-title">Education 🎓</h2>
            <div class="pf-entry-list">${educationHtml}</div>
          </section>
        ` : ''}

        ${skillsHtml ? `
          <section class="pf-section">
            <h2 class="pf-section-title">Skills 💡</h2>
            <div class="pf-skills-wrap">${skillsHtml}</div>
          </section>
        ` : ''}

        ${renderExperienceSection('Experience 🌟')}
      </div>
    `;
  }

  // ---------- Template 1: Blossom (Soft & Classic — default) ----------
  return `
    <div class="portfolio-canvas tpl-blossom">
      <header class="pf-hero">
        <span class="deco-dot" style="top: 16px; left: 20px;">🌸</span>
        <span class="deco-dot" style="top: 16px; right: 20px;">✨</span>
        ${avatarHtml}
        <h1 class="pf-name">${escapeHtml(portfolio.fullName)} 🌸</h1>
        ${portfolio.tagline ? `<p class="pf-tagline">${escapeHtml(portfolio.tagline)}</p>` : ''}
        ${portfolio.bio ? `<p class="pf-bio">${escapeHtml(portfolio.bio)}</p>` : ''}
        ${emailHtml}
        ${linksHtml ? `<div style="margin-top: 16px; display: flex; justify-content: center;">${linksHtml}</div>` : ''}
      </header>

      ${skillsHtml ? `
        <section class="pf-section">
          <h2 class="pf-section-title">Skills &amp; Strengths 💡</h2>
          <div class="pf-skills-wrap">${skillsHtml}</div>
        </section>
      ` : ''}

      ${projectsHtml ? `
        <section class="pf-section">
          <h2 class="pf-section-title">Proudest Projects 💻</h2>
          <div class="pf-projects-grid">${projectsHtml}</div>
        </section>
      ` : ''}

      ${publicationsHtml ? `
        <section class="pf-section">
          <h2 class="pf-section-title">Publications 📚</h2>
          <div class="pf-pub-list">${publicationsHtml}</div>
        </section>
      ` : ''}

      ${educationHtml ? `
        <section class="pf-section">
          <h2 class="pf-section-title">Education 🎓</h2>
          <div class="pf-entry-list">${educationHtml}</div>
        </section>
      ` : ''}

      ${renderExperienceSection('Experience 🌟')}
    </div>
  `;
}
