// ============================================================
// Eloria — Express Server
// Serves all 8 Eloria pages, static assets, and sample data.
// Works both locally (npm start) and when deployed on Vercel.
// ============================================================

const path = require('path');
const express = require('express');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Parse JSON and form bodies (helpful for upcoming database/AI steps)
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files (CSS, client JS, logo & favicon) from /public
app.use(express.static(path.join(__dirname, 'public')));

// Helper to send an HTML page from the /views folder
function sendPage(res, filename) {
  return res.sendFile(path.join(__dirname, 'views', filename));
}

// Sample portfolio data (Ayesha Khan) — no database yet!
const samplePortfolio = {
  slug: 'ayesha-khan',
  template: 'blossom',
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

// -------------------- API ROUTES --------------------
// Returns sample student data for the frontend pages
app.get('/api/sample-portfolio', (req, res) => {
  res.json(samplePortfolio);
});

// -------------------- PAGE ROUTES --------------------
// 1. Home page
app.get('/', (req, res) => sendPage(res, 'index.html'));

// 2. Log in / Sign up page
app.get('/login', (req, res) => sendPage(res, 'login.html'));
app.get('/signup', (req, res) => sendPage(res, 'login.html'));

// 3. Create Portfolio page
app.get('/create', (req, res) => sendPage(res, 'create.html'));

// 4. Choose Template page
app.get('/templates', (req, res) => sendPage(res, 'templates.html'));

// 5. Preview page
app.get('/preview', (req, res) => sendPage(res, 'preview.html'));

// 6. My Portfolio page (Dashboard)
app.get('/dashboard', (req, res) => sendPage(res, 'dashboard.html'));
app.get('/my-portfolio', (req, res) => sendPage(res, 'dashboard.html'));

// 7. Public Portfolio page (shareable link)
app.get('/portfolio', (req, res) => sendPage(res, 'portfolio.html'));
app.get('/p/:slug', (req, res) => sendPage(res, 'portfolio.html'));

// 8. Cute 404 page (catches any route that doesn't exist)
app.use((req, res) => {
  res.status(404).sendFile(path.join(__dirname, 'views', '404.html'));
});

// Start the server only when running locally (not when imported by Vercel)
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`🌸 Eloria is blooming at http://localhost:${PORT}`);
  });
}

module.exports = app;
