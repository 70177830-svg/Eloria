// ============================================================
// Eloria — Neon Auth (Managed Better Auth) Helper
// Uses DATABASE_VITE_NEON_AUTH_URL so it works both locally
// and on Vercel. Stores only the signed Neon Auth session
// cookie in an HttpOnly first-party cookie — never exposes
// passwords, session tokens, or private login details.
// ============================================================

const { neon } = require('@neondatabase/serverless');

const SESSION_COOKIE_NAME = 'eloria_session';
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

let authSqlClient = null;
function getAuthSql() {
  const dbUrl = (process.env.DATABASE_URL || '').trim();
  if (!dbUrl) return null;
  if (!authSqlClient) {
    authSqlClient = neon(dbUrl);
  }
  return authSqlClient;
}

function getNeonAuthConfig() {
  const rawUrl = (process.env.DATABASE_VITE_NEON_AUTH_URL || '').trim().replace(/\/+$/, '');
  if (!rawUrl) {
    const err = new Error('Server problem: authentication service is not configured. Please try again later 🌸');
    err.status = 503;
    throw err;
  }
  const origin = new URL(rawUrl).origin;
  return { baseUrl: rawUrl, origin };
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const cookies = {};
  if (!header) return cookies;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        cookies[key] = decodeURIComponent(val);
      } catch (_) {
        cookies[key] = val;
      }
    }
  }
  return cookies;
}

function isHttpsRequest(req) {
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  return Boolean(req.secure || forwardedProto === 'https');
}

function setSessionCookie(req, res, neonSignedToken) {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(neonSignedToken)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${SESSION_MAX_AGE_SECONDS}`
  ];
  if (isHttpsRequest(req)) {
    parts.push('Secure');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req, res) {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0'
  ];
  if (isHttpsRequest(req)) {
    parts.push('Secure');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function extractNeonSessionCookieValue(response) {
  let setCookies = [];
  if (typeof response.headers.getSetCookie === 'function') {
    setCookies = response.headers.getSetCookie();
  } else {
    const single = response.headers.get('set-cookie');
    if (single) setCookies = [single];
  }

  for (const raw of setCookies) {
    const pair = raw.split(';')[0] || '';
    const eqIdx = pair.indexOf('=');
    if (eqIdx === -1) continue;
    const name = pair.slice(0, eqIdx).trim();
    const value = pair.slice(eqIdx + 1).trim();
    if (
      name === '__Secure-neon-auth.session_token' ||
      name === 'neon-auth.session_token' ||
      name === '__Secure-better-auth.session_token' ||
      name === 'better-auth.session_token'
    ) {
      try {
        return decodeURIComponent(value);
      } catch (_) {
        return value;
      }
    }
  }
  return null;
}

function toSafeUser(rawUser) {
  if (!rawUser || !rawUser.id) return null;
  return {
    id: String(rawUser.id),
    name: String(rawUser.name || '').trim(),
    email: String(rawUser.email || '').trim().toLowerCase()
  };
}

async function lookupAuthUserByEmail(email) {
  try {
    const sql = getAuthSql();
    if (!sql) return null;
    const rows = await sql`
      SELECT u.id, u.email, u."emailVerified",
        EXISTS (
          SELECT 1 FROM neon_auth.account a
          WHERE a."userId" = u.id AND a."providerId" = 'credential' AND a.password IS NOT NULL
        ) AS has_password
      FROM neon_auth."user" u
      WHERE LOWER(TRIM(u.email)) = LOWER(TRIM(${email}))
      LIMIT 1
    `;
    return rows[0] || null;
  } catch (_) {
    return null;
  }
}

function friendlyAuthError(status, data, fallback) {
  const code = String(data?.code || '').toUpperCase();
  const msg = String(data?.message || '').toLowerCase();

  if (code.includes('USER_ALREADY_EXISTS') || msg.includes('already exists') || msg.includes('already registered')) {
    return 'Oops, an account with that email already exists — try logging in instead 🌸';
  }
  if (code.includes('EMAIL_NOT_VERIFIED') || msg.includes('not verified') || status === 403) {
    return 'Your email address is not verified yet. Please check your inbox for a verification link 🌸';
  }
  if (code.includes('PASSWORD_TOO_SHORT') || msg.includes('password is too short') || msg.includes('at least 8')) {
    return 'Oops, please choose a password with at least 8 characters 🌸';
  }
  if (code.includes('INVALID_EMAIL') && !code.includes('PASSWORD')) {
    return 'Oops, please enter a valid email address 🌸';
  }
  if (status === 429) {
    return 'Whoa, too many tries in a row — take a quick breath and try again in a moment 🌸';
  }
  if (status >= 500) {
    return 'Server problem: we couldn\'t reach the authentication service right now. Please try again in a moment 🌸';
  }
  return fallback;
}

async function signUpWithEmail({ name, email, password }) {
  const { baseUrl, origin } = getNeonAuthConfig();
  let response;
  try {
    response = await fetch(`${baseUrl}/sign-up/email`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Origin': origin
      },
      body: JSON.stringify({ name, email: email.trim().toLowerCase(), password })
    });
  } catch (_) {
    const err = new Error('Server problem: we couldn\'t reach the authentication service right now. Please try again 🌸');
    err.status = 503;
    throw err;
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(
      friendlyAuthError(response.status, data, 'Oops, we couldn\'t create your account right now. Please try again 🌸')
    );
    err.status = response.status >= 400 && response.status < 500 ? response.status : 503;
    throw err;
  }

  const sessionCookie = extractNeonSessionCookieValue(response);
  return {
    user: toSafeUser(data?.user),
    sessionCookie
  };
}

async function signInWithEmail({ email, password }) {
  const { baseUrl, origin } = getNeonAuthConfig();
  const normalizedEmail = String(email || '').trim().toLowerCase();

  // Look up existing account first so mixed-case legacy emails work and errors are truthful
  const existingUser = await lookupAuthUserByEmail(normalizedEmail);
  const emailToSend = existingUser?.email || normalizedEmail;

  let response;
  try {
    response = await fetch(`${baseUrl}/sign-in/email`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Origin': origin
      },
      body: JSON.stringify({ email: emailToSend, password })
    });
  } catch (_) {
    const err = new Error('Server problem: we couldn\'t reach the authentication service right now. Please try again 🌸');
    err.status = 503;
    throw err;
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const code = String(data?.code || '').toUpperCase();
    const msg = String(data?.message || '').toLowerCase();

    if (
      code.includes('INVALID_EMAIL_OR_PASSWORD') ||
      code.includes('INVALID_PASSWORD') ||
      msg.includes('invalid email or password') ||
      response.status === 401
    ) {
      if (existingUser === null) {
        // Only say "account not found" if DB lookup actually ran and found nothing;
        // if DB lookup couldn't run, fall back to general message.
        const sqlAvailable = Boolean(getAuthSql());
        if (sqlAvailable) {
          const err = new Error('No account found with that email address. Please check for typos or sign up first 🌸');
          err.status = 404;
          throw err;
        }
      } else if (!existingUser.has_password) {
        const err = new Error('This account does not have a password login set up. Please sign up or reset your password 🌸');
        err.status = 401;
        throw err;
      } else {
        const err = new Error('Incorrect password for this account. Please double-check your password and try again 🌸');
        err.status = 401;
        throw err;
      }
    }

    const err = new Error(
      friendlyAuthError(response.status, data, 'Server problem: we couldn\'t log you in right now. Please try again 🌸')
    );
    err.status = response.status >= 500 ? 503 : response.status;
    throw err;
  }

  const sessionCookie = extractNeonSessionCookieValue(response);
  return {
    user: toSafeUser(data?.user),
    sessionCookie
  };
}

async function getSession(req) {
  const cookies = parseCookies(req);
  const rawToken = cookies[SESSION_COOKIE_NAME];
  if (!rawToken) return null;

  try {
    const { baseUrl, origin } = getNeonAuthConfig();
    const encoded = encodeURIComponent(rawToken);
    const response = await fetch(`${baseUrl}/get-session`, {
      method: 'GET',
      headers: {
        'Origin': origin,
        'Cookie': `__Secure-neon-auth.session_token=${encoded}; neon-auth.session_token=${encoded}`
      }
    });

    if (!response.ok) return null;
    const data = await response.json().catch(() => null);
    if (!data || !data.user || !data.user.id) return null;
    return toSafeUser(data.user);
  } catch (_) {
    return null;
  }
}

async function signOutSession(req) {
  const cookies = parseCookies(req);
  const rawToken = cookies[SESSION_COOKIE_NAME];
  if (!rawToken) return;

  try {
    const { baseUrl, origin } = getNeonAuthConfig();
    const encoded = encodeURIComponent(rawToken);
    await fetch(`${baseUrl}/sign-out`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Origin': origin,
        'Cookie': `__Secure-neon-auth.session_token=${encoded}; neon-auth.session_token=${encoded}`
      },
      body: JSON.stringify({})
    });
  } catch (_) {
    // Clearing the local cookie still logs the user out cleanly
  }
}

async function requireAuth(req, res, next) {
  try {
    const user = await getSession(req);
    if (!user) {
      return res.status(401).json({ error: 'Please log in to view or edit your portfolio 🌸' });
    }
    req.authUser = user;
    return next();
  } catch (_) {
    return res.status(500).json({ error: 'Oops, we had trouble checking your login. Please try again 🌸' });
  }
}

module.exports = {
  signUpWithEmail,
  signInWithEmail,
  getSession,
  signOutSession,
  setSessionCookie,
  clearSessionCookie,
  requireAuth
};
