const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const { rateLimit } = require('express-rate-limit');
const crypto = require('node:crypto');
const path = require('node:path');
require('dotenv').config();

const app = express();
const port = Number(process.env.PORT || 3000);
const cloudflareAccountId = process.env.CLOUDFLARE_ACCOUNT_ID;
const cloudflareApiToken = process.env.CLOUDFLARE_API_TOKEN;
const enabled = process.env.DYNAMIK_GENERATION_ENABLED === 'true';
const generatedMedia = new Map();
const IMAGE_MODEL = '@cf/black-forest-labs/flux-2-klein-9b';
const MEDIA_TTL_MS = 60 * 60 * 1000;
const MAX_MEDIA_ITEMS = 80;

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

async function runCloudflareImage(prompt, sourceImage = null) {
  const url = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(cloudflareAccountId)}/ai/run/${IMAGE_MODEL}`;
  const form = new FormData();
  form.append('prompt', prompt);
  if (sourceImage) form.append('input_image_0', new Blob([sourceImage], { type: 'image/png' }), 'source.png');
  const response = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${cloudflareApiToken}` },
    body: form,
    signal: AbortSignal.timeout(60_000)
  });
  const contentType = response.headers.get('content-type') || '';

  if (!response.ok) {
    const body = await response.text();
    let message = `Cloudflare Workers AI returned HTTP ${response.status}`;
    try {
      const data = JSON.parse(body);
      if (Array.isArray(data.errors) && data.errors[0]?.message) message = data.errors[0].message;
      else if (typeof data.message === 'string') message = data.message;
    } catch {}
    throw new Error(message);
  }

  if (contentType.startsWith('image/')) {
    const image = Buffer.from(await response.arrayBuffer());
    if (image.length < 100) throw new Error('Cloudflare returned an empty image.');
    return image;
  }

  const data = await response.json().catch(() => ({}));
  let encoded = data.result?.image || data.result?.response || data.image;
  if (typeof encoded !== 'string' || encoded.length < 100) {
    const message = Array.isArray(data.errors) && data.errors[0]?.message ? data.errors[0].message : 'Cloudflare returned an unexpected image response.';
    throw new Error(message);
  }
  encoded = encoded.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '');
  const image = Buffer.from(encoded, 'base64');
  if (image.length < 100) throw new Error('Cloudflare returned invalid image data.');
  return image;
}

app.post('/api/generations', createLimit, async (req, res) => {
  if (!enabled) return res.status(503).json({ error: 'AI generation is not enabled. Set DYNAMIK_GENERATION_ENABLED=true in the server configuration.' });
  if (!cloudflareAccountId || !cloudflareApiToken) return res.status(503).json({ error: 'The server needs CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN configured.' });
  const { prompt, mode, style = 'Cinematic' } = req.body || {};
  if (typeof prompt !== 'string' || prompt.trim().length < 3 || prompt.length > 600) return res.status(400).json({ error: 'Enter a prompt between 3 and 600 characters.' });
  if (!['image', 'video'].includes(mode)) return res.status(400).json({ error: 'Choose image or video generation.' });
  if (mode === 'video') return res.status(501).json({ error: 'Cloudflare Workers AI currently supports image generation here, not text-to-video. Choose Image or connect a separate video provider.' });
  const safeStyle = ['Cinematic', 'Photorealistic', 'Anime', '3D cartoon', 'Illustration', 'Dreamlike'].includes(style) ? style : 'Cinematic';

  try {
    const image = await runCloudflareImage(`${prompt.trim()}, ${safeStyle.toLowerCase()} style`);
    const id = crypto.randomUUID();
    generatedMedia.set(id, { image, clientId: req.dynamikClientId, expiresAt: Date.now() + MEDIA_TTL_MS });
    while (generatedMedia.size > MAX_MEDIA_ITEMS) generatedMedia.delete(generatedMedia.keys().next().value);
    res.status(202).json({ id, status: 'processing', mode, prompt: prompt.trim(), style: safeStyle });
  } catch (error) {
    console.error('Cloudflare Workers AI image generation failed:', error.message);
    res.status(502).json({ error: 'Cloudflare could not generate the image. Check your account, API token permissions, free usage allowance, and model availability.' });
  }
});

app.post('/api/generations/:id/edit', createLimit, async (req, res) => {
  if (!enabled || !cloudflareAccountId || !cloudflareApiToken) return res.status(503).json({ error: 'AI generation is not enabled on this server.' });
  const { prompt } = req.body || {};
  if (typeof prompt !== 'string' || prompt.trim().length < 3 || prompt.length > 600) return res.status(400).json({ error: 'Enter an edit instruction between 3 and 600 characters.' });
  const id = req.params.id;
  const item = generatedMedia.get(id);
  if (!/^[a-f0-9-]{36}$/i.test(id) || !item || item.clientId !== req.dynamikClientId || item.expiresAt <= Date.now()) {
    generatedMedia.delete(id);
    return res.status(404).json({ error: 'This image is missing or its temporary result expired. Generate it again to edit.' });
  }

  try {
    const edited = await runCloudflareImage(prompt.trim(), item.image);
    item.image = edited;
    item.expiresAt = Date.now() + MEDIA_TTL_MS;
    res.json({ id, status: 'succeeded', output: `/api/generated/${id}` });
  } catch (error) {
    console.error('Cloudflare Workers AI image edit failed:', error.message);
    res.status(502).json({ error: 'Could not edit this image. Try a simpler instruction or check the Cloudflare model and account.' });
  }
});

app.get('/api/generations/:id', (req, res) => {
  if (!enabled || !cloudflareAccountId || !cloudflareApiToken) return res.status(503).json({ error: 'AI generation is not enabled on this server.' });
  const id = req.params.id;
  const item = generatedMedia.get(id);
  if (!/^[a-f0-9-]{36}$/i.test(id) || !item || item.clientId !== req.dynamikClientId || item.expiresAt <= Date.now()) {
    generatedMedia.delete(id);
    return res.status(404).json({ error: 'Generation not found or its temporary result expired.' });
  }
  res.json({ id, status: 'succeeded', output: `/api/generated/${id}` });
});

app.get('/api/generated/:id', (req, res) => {
  const id = req.params.id;
  const item = generatedMedia.get(id);
  if (!/^[a-f0-9-]{36}$/i.test(id) || !item || item.clientId !== req.dynamikClientId || item.expiresAt <= Date.now()) {
    generatedMedia.delete(id);
    return res.status(404).json({ error: 'Generated image not found or expired.' });
  }
  res.set({ 'Content-Type': 'image/png', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
  res.send(item.image);
});

app.get('/api/health', (_req, res) => res.json({ ok: true, generationEnabled: enabled && Boolean(cloudflareAccountId && cloudflareApiToken), provider: 'Cloudflare Workers AI', videoGeneration: false }));
app.use(express.static(path.join(__dirname)));
app.get('/{*path}', (_req, res) => res.sendFile(path.join(__dirname, 'index.html')));
app.listen(port, () => console.log(`Dynamik is running at http://localhost:${port}`));
