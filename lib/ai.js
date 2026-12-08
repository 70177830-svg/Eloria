// ============================================================
// Eloria — Google Gemini AI Writing Helper (Server-Side Only)
// Uses Gemini's OpenAI-compatible Chat Completions endpoint
// with a free-tier Flash model (gemini-2.5-flash).
// GEMINI_API_KEY stays strictly on the server.
// ============================================================

const GEMINI_OPENAI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/openai';
const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';
const FRIENDLY_AI_NAP_MESSAGE = 'Our AI helper is taking a little nap 😴 Please try again in a moment.';

function buildSystemPrompt(kind) {
  const targetLabel = kind === 'project' ? 'a student portfolio project description' : 'a short student portfolio bio';
  return [
    `You are a gentle, helpful writing editor polishing ${targetLabel} for a university student or fresh graduate.`,
    'Rules you MUST strictly follow:',
    '1. Improve ONLY the student\'s own words so they read clearer, warmer, and more professional.',
    '2. Keep the exact same meaning and personal voice.',
    '3. NEVER invent or add fake skills, tools, companies, awards, numbers, or achievements not mentioned by the student.',
    '4. Keep the result concise — maximum 60 words.',
    '5. Output ONLY the polished text as plain text. No quotes, no markdown, no bullet points, no intro or explanation.'
  ].join('\n');
}

function cleanSuggestion(rawText) {
  let text = String(rawText || '').trim();
  // Strip wrapping quotes if the model added them
  if ((text.startsWith('"') && text.endsWith('"')) || (text.startsWith('“') && text.endsWith('”'))) {
    text = text.slice(1, -1).trim();
  }
  return text;
}

async function polishStudentText({ text, kind = 'bio', projectTitle = '' }) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    console.warn('AI polish skipped: GEMINI_API_KEY is not configured.');
    const err = new Error(FRIENDLY_AI_NAP_MESSAGE);
    err.status = 503;
    throw err;
  }

  const model = (process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim();
  const userMessage = kind === 'project' && projectTitle
    ? `Project title (for context only — do not invent new details): ${projectTitle}\n\nText to polish:\n${text}`
    : `Text to polish:\n${text}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(`${GEMINI_OPENAI_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: buildSystemPrompt(kind) },
          { role: 'user', content: userMessage }
        ],
        temperature: 0.4,
        max_tokens: 180
      }),
      signal: controller.signal
    });

    if (!response.ok) {
      console.warn(`Gemini API returned status ${response.status} for model ${model}`);
      const err = new Error(FRIENDLY_AI_NAP_MESSAGE);
      err.status = 503;
      throw err;
    }

    const data = await response.json().catch(() => null);
    const content = cleanSuggestion(data?.choices?.[0]?.message?.content);

    if (!content) {
      const err = new Error(FRIENDLY_AI_NAP_MESSAGE);
      err.status = 503;
      throw err;
    }

    return content;
  } catch (err) {
    if (err.status === 503) throw err;
    console.warn('Gemini API request failed:', err.name || 'Error');
    const friendlyErr = new Error(FRIENDLY_AI_NAP_MESSAGE);
    friendlyErr.status = 503;
    throw friendlyErr;
  } finally {
    clearTimeout(timer);
  }
}

module.exports = {
  polishStudentText,
  FRIENDLY_AI_NAP_MESSAGE,
  DEFAULT_GEMINI_MODEL,
  GEMINI_OPENAI_BASE_URL
};
