// Server-side AI call. The Gemini key is read from the GEMINI_API_KEY setting in
// Vercel and never reaches the browser. Do not rename it to VITE_*.
// Flash-Lite writes much faster. If Google refuses it, the bigger model is the backup.
const MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const BACKUP = 'gemini-flash-latest';
const fail = (res, status, message) => res.status(status).json({ error: { message } });

export default async function handler(req, res) {
  if (req.method !== 'POST') return fail(res, 405, 'Method not allowed');
  const key = process.env.GEMINI_API_KEY;
  if (!key) return fail(res, 503, 'AI is not set up yet.');

  const expected = process.env.APP_PASSWORD;
  if (!expected) return fail(res, 503, 'AI password is not set up yet.');
  if (req.headers['x-app-password'] !== expected) return fail(res, 401, 'Wrong password.');

  const { contents, systemInstruction, generationConfig } = req.body || {};
  if (!Array.isArray(contents)) return fail(res, 400, 'Nothing to send to the AI.');

  const ask = (model, config) => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({ contents, systemInstruction, generationConfig: config })
  });

  try {
    let r = await ask(MODEL, generationConfig);
    if (!r.ok) r = await ask(BACKUP, { ...generationConfig, thinkingConfig: { thinkingLevel: 'low' } });
    return res.status(r.status).json(await r.json());
  } catch (e) {
    return fail(res, 502, 'Could not reach the AI. Please try again.');
  }
}
