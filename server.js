const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const { rateLimit } = require('express-rate-limit');
const crypto = require('node:crypto');
const path = require('node:path');
require('dotenv').config();

const app = express();
const port = Number(process.env.PORT || 3000);
const falKey = process.env.FAL_KEY;
const enabled = process.env.DYNAMIK_GENERATION_ENABLED === 'true';
const ownedRequests = new Map();
const models = {
  image: 'fal-ai/flux/schnell',
  video: 'bytedance/seedance-2.0/text-to-video'
};

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }));
app.use(express.json({ limit: '20kb' }));
app.use(cookieParser());

function clientId(req, res, next) {
  let id = req.cookies.dynamik_client;
  if (!id || !/^[a-f0-9-]{36}$/i.test(id)) {
    id = crypto.randomUUID();
    res.cookie('dynamik_client', id, { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production', maxAge: 1000 * 60 * 60 * 24 * 30 });
  }
  req.dynamikClientId = id;
  next();
}
app.use('/api', clientId);

const createLimit = rateLimit({ windowMs: 30 * 60 * 1000, limit: 8, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'You’ve reached the demo generation limit. Please try again later.' } });

async function falRequest(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { Authorization: `Key ${falKey}`, 'Content-Type': 'application/json', ...(options.headers || {}) },
    signal: AbortSignal.timeout(30_000)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = typeof data.detail === 'string' ? data.detail : typeof data.error === 'string' ? data.error : typeof data.message === 'string' ? data.message : `fal.ai returned HTTP ${response.status}`;
    throw new Error(message);
  }
  return data;
}

app.post('/api/generations', createLimit, async (req, res) => {
  if (!enabled) return res.status(503).json({ error: 'AI generation is not enabled yet. Set DYNAMIK_GENERATION_ENABLED=true in the server configuration.' });
  if (!falKey) return res.status(503).json({ error: 'The server is missing its fal.ai API key (FAL_KEY).' });
  const { prompt, mode, style = 'Cinematic' } = req.body || {};
  if (typeof prompt !== 'string' || prompt.trim().length < 3 || prompt.length > 600) return res.status(400).json({ error: 'Enter a prompt between 3 and 600 characters.' });
  if (!['image', 'video'].includes(mode)) return res.status(400).json({ error: 'Choose image or video generation.' });
  const safeStyle = ['Cinematic', 'Photorealistic', 'Anime', '3D cartoon', 'Illustration', 'Dreamlike'].includes(style) ? style : 'Cinematic';
  const model = models[mode];
  const input = { prompt: `${prompt.trim()}, ${safeStyle.toLowerCase()} style` };

  try {
    const queued = await falRequest(`https://queue.fal.run/${model}`, { method: 'POST', body: JSON.stringify(input) });
    if (typeof queued.request_id !== 'string' || !/^[\w-]{8,128}$/.test(queued.request_id)) throw new Error('fal.ai did not return a valid request ID.');
    ownedRequests.set(queued.request_id, { clientId: req.dynamikClientId, model, mode });
    res.status(202).json({ id: queued.request_id, status: 'processing', mode, prompt: prompt.trim(), style: safeStyle });
  } catch (error) {
    console.error('fal.ai create request failed:', error.message);
    res.status(502).json({ error: 'Could not start generation. Check your fal.ai key, account credits, and model availability.' });
  }
});

app.get('/api/generations/:id', async (req, res) => {
  if (!enabled || !falKey) return res.status(503).json({ error: 'AI generation is not enabled on this server.' });
  const requestId = req.params.id;
  const owned = ownedRequests.get(requestId);
  if (!/^[\w-]{8,128}$/.test(requestId) || !owned || owned.clientId !== req.dynamikClientId) return res.status(404).json({ error: 'Generation not found.' });

  const baseUrl = `https://queue.fal.run/${owned.model}/requests/${encodeURIComponent(requestId)}`;
  try {
    const status = await falRequest(`${baseUrl}/status`);
    if (status.status === 'IN_QUEUE' || status.status === 'IN_PROGRESS') return res.json({ id: requestId, status: 'processing' });
    if (status.status !== 'COMPLETED') {
      ownedRequests.delete(requestId);
      return res.json({ id: requestId, status: 'failed', error: 'The model could not complete this generation. Try a different prompt.' });
    }

    const result = await falRequest(baseUrl);
    const media = owned.mode === 'video' ? result.video : Array.isArray(result.images) ? result.images[0] : null;
    const url = typeof media === 'string' ? media : media?.url;
    if (typeof url !== 'string' || !url.startsWith('https://')) throw new Error('fal.ai completed the request without a valid media URL.');
    ownedRequests.delete(requestId);
    res.json({ id: requestId, status: 'succeeded', output: url });
  } catch (error) {
    console.error('fal.ai poll request failed:', error.message);
    res.status(502).json({ error: 'Could not check the generation status. Please retry.' });
  }
});

app.get('/api/health', (_req, res) => res.json({ ok: true, generationEnabled: enabled && Boolean(falKey), provider: 'fal.ai' }));
app.use(express.static(path.join(__dirname)));
app.get('/{*path}', (_req, res) => res.sendFile(path.join(__dirname, 'index.html')));
app.listen(port, () => console.log(`Dynamik is running at http://localhost:${port}`));
