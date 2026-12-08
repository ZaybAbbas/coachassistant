// Server-side AI call. The Gemini key is read from the GEMINI_API_KEY setting in
// Vercel and never reaches the browser. Do not rename it to VITE_*.
const MODEL = process.env.GEMINI_MODEL || 'gemini-flash-latest';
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

  // "low" thinking makes the report come back much sooner.
  const ask = (config) => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({ contents, systemInstruction, generationConfig: config })
  });

  try {
    let r = await ask({ ...generationConfig, thinkingConfig: { thinkingLevel: 'low' } });
    // If a model ever rejects that setting, ask again without it.
    if (r.status === 400) r = await ask(generationConfig);
    return res.status(r.status).json(await r.json());
  } catch (e) {
    return fail(res, 502, 'Could not reach the AI. Please try again.');
  }
}
