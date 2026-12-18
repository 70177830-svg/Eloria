# Eloria 🌸 — AI Student Portfolio Builder

**Where student stories bloom.**  
Eloria is a full-stack web application that helps university students and fresh graduates create, customize, polish, and publish personal portfolios in minutes.

- **Live Website:** https://eloria-iota.vercel.app
- **GitHub Repository:** https://github.com/70177830-svg/Eloria

---

## ✨ Features

- **Student Authentication (Neon Auth):** Secure email sign-up, log-in, and log-out with HttpOnly session cookies and clear, truthful error messages.
- **Profile & Social Links:** Add GitHub, LinkedIn, Google Scholar, ORCID, Instagram, Facebook, YouTube, or personal website links with automatic platform detection and icons.
- **ORCID, DOI/Crossref & GitHub Import:**
  - Import research publications automatically by **ORCID iD** or **DOI** (via Crossref).
  - Import repositories and project descriptions directly from **GitHub** by username.
- **6 Portfolio Templates:**
  - *Basic:* **Blossom**, **Lavender Dream**, **Petal Minimal**
  - *Professional:* **Executive**, **Midnight**, **Studio**
- **AI Writing Helper (Groq):** One-click *"Polish with AI"* for student bios, project descriptions, and publication summaries using Llama on Groq.
- **Public Shareable Links & PDF Download:** Publish to `/p/<your-slug>` and export any portfolio cleanly via **Download as PDF** (print-ready layout).
- **Admin Panel (`/admin`):** Role-protected dashboard backed by the `admins` table in Neon PostgreSQL with live stats (students, portfolios, published, drafts), searchable portfolio table, Publish/Unpublish toggle, and Delete with in-page confirmation.

---

## 🛠️ Tech Stack

- **Backend:** Node.js, Express (`server.js`, `api/index.js`)
- **Database:** Neon PostgreSQL (`@neondatabase/serverless`)
- **Authentication:** Neon Auth (Managed Better Auth)
- **AI Integration:** Groq API (`llama-3.1-8b-instant` / Groq Chat Completions)
- **External Importers:** ORCID Public API, Crossref API, GitHub REST API
- **Frontend:** Vanilla HTML5, CSS3, JavaScript (responsive pink & lavender design system)
- **Deployment:** Vercel Serverless Functions (`vercel.json`)

---

## 📁 Folder Structure

```text
Eloria/
├── api/
│   └── index.js          # Vercel serverless entry point
├── lib/
│   ├── ai.js             # Groq AI writing helper
│   ├── auth.js           # Neon Auth session & login/signup helpers
│   ├── db.js             # Neon PostgreSQL queries (portfolios & admins tables)
│   └── importers.js      # ORCID, Crossref DOI, and GitHub importers
├── public/
│   ├── css/
│   │   ├── style.css     # Main Eloria pink & lavender design system
│   │   └── templates.css # Styles for all 6 portfolio templates + PDF print
│   ├── images/
│   │   ├── favicon.png
│   │   └── logo.png
│   └── js/
│       └── data.js       # Client API helpers, navbar auth sync & template renderer
├── views/
│   ├── index.html        # Landing page
│   ├── login.html        # Log in / Sign up page
│   ├── create.html       # Portfolio builder & importers
│   ├── templates.html    # Template gallery
│   ├── preview.html      # Live preview & publish modal
│   ├── dashboard.html    # Student personal dashboard
│   ├── portfolio.html    # Public portfolio page (/p/:slug)
│   ├── admin.html        # Admin dashboard (/admin)
│   ├── 403.html          # Friendly access-denied page
│   └── 404.html          # Friendly not-found page
├── .env.example          # Example environment variable names
├── package.json
├── server.js             # Express routes & middleware
└── vercel.json           # Vercel routing config
```

---

## 🚀 How to Run Locally

1. **Clone the repository:**
   ```bash
   git clone https://github.com/70177830-svg/Eloria.git
   cd Eloria
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure environment variables:**  
   Copy `.env.example` to `.env` and fill in your own values:
   ```bash
   cp .env.example .env
   ```

4. **Start the server:**
   ```bash
   npm start
   ```
   Open `http://localhost:3000` in your browser.

---

## 🔐 Environment Variables

Only the variable **names** are listed below (never commit actual values):

- `PORT`
- `NODE_ENV`
- `APP_NAME`
- `APP_URL`
- `DATABASE_URL`
- `DATABASE_VITE_NEON_AUTH_URL`
- `GROQ_API_KEY`

---

## 🧪 Test Accounts

- **Admin Account:** `eloria.admin@example.com`
- **Student Account:** `eloria.user@example.com` (includes published sample portfolio at `/p/eman-khalid`)

> Passwords are provided separately in the submission form and are never stored in this repository.
