// ============================================================
// Eloria — Shared Client-Side API Helpers, Auth Sync & Renderer
// Connects every page to Neon Auth & Neon PostgreSQL via
// Eloria's Express API routes (no localStorage data leaks).
// ============================================================

// Clear any legacy localStorage demo key so student data never mixes
try {
  localStorage.removeItem('eloria_portfolio_v1');
} catch (_) {}

// Built-in sample portfolio (Ayesha Khan) — used ONLY when a student
// explicitly clicks "Fill with Sample Data" or views /p/ayesha-khan
const DEFAULT_PORTFOLIO = {
  slug: 'ayesha-khan',
  template: 'blossom', // 'blossom' | 'lavender' | 'petal'
  published: true,
  fullName: 'Ayesha Khan',
  tagline: 'BS Computer Science Student & Creative Frontend Builder',
  bio: 'Final-year Computer Science student passionate about building warm, accessible web apps and human-centered interfaces. Always learning, creating, and turning campus ideas into real digital products.',
  email: 'ayesha.khan@student.edu',
  photo: '',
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
      link: 'https://github.com/ayesha-khan/bloomstudy'
    },
    {
      title: 'CampusReads — Book Exchange App',
      description: 'Created a peer-to-peer textbook sharing web app for students to swap course notes and gently used textbooks across departments with instant search.',
      tools: 'Express, JavaScript, Figma, CSS Grid',
      link: 'https://github.com/ayesha-khan/campusreads'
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
    name: 'Blossom 🌸',
    shortDesc: 'Soft and classic',
    description: 'Centered blush hero, rose-tinted cards, and delicate floral warmth for a memorable first impression.'
  },
  lavender: {
    id: 'lavender',
    name: 'Lavender Dream 💜',
    shortDesc: 'Modern two-column',
    description: 'A dreamy lavender sidebar for your intro, education, and skills paired with a spacious project showcase.'
  },
  petal: {
    id: 'petal',
    name: 'Petal Minimal 🤍',
    shortDesc: 'Clean and simple',
    description: 'Airy cream-white stationery elegance with generous breathing room and refined typography.'
  }
};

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

// Create a clean URL slug from a student's name (e.g. "Ayesha Khan" -> "ayesha-khan")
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
  const slug = portfolio?.slug || slugify(portfolio?.fullName || 'ayesha-khan') || 'ayesha-khan';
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

  if (navActions) {
    navActions.innerHTML = `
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
// Portfolio Renderer — renders Blossom, Lavender Dream, or Petal Minimal
// ============================================================
function renderPortfolioHTML(portfolio, templateOverride) {
  const tpl = templateOverride || portfolio.template || 'blossom';
  const initials = getInitials(portfolio.fullName);
  const avatarHtml = portfolio.photo
    ? `<div class="pf-avatar"><img src="${escapeHtml(portfolio.photo)}" alt="${escapeHtml(portfolio.fullName)}"></div>`
    : `<div class="pf-avatar">${escapeHtml(initials)}</div>`;

  const emailHtml = portfolio.email
    ? `<a class="pf-contact-pill" href="mailto:${escapeHtml(portfolio.email)}">💌 ${escapeHtml(portfolio.email)}</a>`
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
    .map(pr => `
      <article class="pf-project-card">
        <h3 class="pf-project-title">${escapeHtml(pr.title)}</h3>
        ${pr.description ? `<p class="pf-project-desc">${escapeHtml(pr.description)}</p>` : ''}
        ${pr.tools ? `<div class="pf-project-tools">✨ ${escapeHtml(pr.tools)}</div>` : ''}
        ${pr.link ? `<a class="pf-project-link" href="${escapeHtml(pr.link)}" target="_blank" rel="noopener noreferrer">View Project 🔗</a>` : ''}
      </article>
    `)
    .join('');

  const experienceList = (portfolio.experience || []).filter(ex => ex.role || ex.organization);
  const experienceHtml = experienceList.length
    ? `
      <section class="pf-section">
        <h2 class="pf-section-title">Experience 🌟</h2>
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

          ${experienceHtml}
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

        ${experienceHtml}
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

      ${educationHtml ? `
        <section class="pf-section">
          <h2 class="pf-section-title">Education 🎓</h2>
          <div class="pf-entry-list">${educationHtml}</div>
        </section>
      ` : ''}

      ${experienceHtml}
    </div>
  `;
}
