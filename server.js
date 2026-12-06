const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const { rateLimit } = require('express-rate-limit');
const crypto = require('node:crypto');
const path = require('node:path');
require('dotenv').config();

const app = express();
const port = Number(process.env.PORT || 3000);
const replicateToken = process.env.REPLICATE_API_TOKEN;
const enabled = process.env.DYNAMIK_GENERATION_ENABLED === 'true';
const ownedPredictions = new Map();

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
const replicate = async (url, options = {}) => {
  const response = await fetch(url, {
    ...options,
    headers: { Authorization: `Bearer ${replicateToken}`, 'Content-Type': 'application/json', ...(options.headers || {}) },
    signal: AbortSignal.timeout(30_000)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = typeof data.detail === 'string' ? data.detail : typeof data.title === 'string' ? data.title : 'The generation provider rejected the request.';
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }
  return data;
};

app.post('/api/generations', createLimit, async (req, res) => {
  if (!enabled) return res.status(503).json({ error: 'AI generation is not enabled yet. Configure the server’s Replicate API token and enable generation.' });
  if (!replicateToken) return res.status(503).json({ error: 'The server is missing its Replicate API token.' });
  const { prompt, mode, style = 'Cinematic', aspect = 'Landscape', duration = '5 seconds' } = req.body || {};
  if (typeof prompt !== 'string' || prompt.trim().length < 3 || prompt.length > 600) return res.status(400).json({ error: 'Enter a prompt between 3 and 600 characters.' });
  if (!['image', 'video'].includes(mode)) return res.status(400).json({ error: 'Choose image or video generation.' });
  const safeStyle = ['Cinematic', 'Photorealistic', 'Anime', '3D cartoon', 'Illustration', 'Dreamlike'].includes(style) ? style : 'Cinematic';
  const stylePrompt = `${prompt.trim()}, ${safeStyle.toLowerCase()} style`;
  const aspectRatio = ({ Landscape: '16:9', Square: '1:1', Portrait: '9:16' })[aspect] || (['16:9', '1:1', '9:16'].includes(aspect) ? aspect : '16:9');
  const model = mode === 'image' ? 'black-forest-labs/flux-schnell' : 'lightricks/ltx-video';
  const input = mode === 'image'
    ? { prompt: stylePrompt, aspect_ratio: aspectRatio, num_outputs: 1, output_format: 'webp', output_quality: 85 }
    : { prompt: stylePrompt, aspect_ratio: aspectRatio, duration: duration === '10 seconds' ? 10 : 5 };
  try {
    const prediction = await replicate(`https://api.replicate.com/v1/models/${model}/predictions`, { method: 'POST', body: JSON.stringify({ input }) });
    ownedPredictions.set(prediction.id, req.dynamikClientId);
    res.status(202).json({ id: prediction.id, status: prediction.status, mode, prompt: prompt.trim(), style: safeStyle });
  } catch (error) {
    console.error('Replicate create prediction failed:', error.message);
    res.status(502).json({ error: 'Could not start generation. Check the provider configuration and try again.' });
  }
});

app.get('/api/generations/:id', async (req, res) => {
  if (!enabled || !replicateToken) return res.status(503).json({ error: 'AI generation is not enabled on this server.' });
  const predictionId = req.params.id;
  if (!/^[a-f0-9-]{20,}$/i.test(predictionId) || ownedPredictions.get(predictionId) !== req.dynamikClientId) return res.status(404).json({ error: 'Generation not found.' });
  try {
    const prediction = await replicate(`https://api.replicate.com/v1/predictions/${encodeURIComponent(predictionId)}`);
    res.json({ id: prediction.id, status: prediction.status, output: prediction.output || null, error: prediction.status === 'failed' ? 'The model could not complete this generation. Try a different prompt.' : undefined });
    if (['succeeded', 'failed', 'canceled'].includes(prediction.status)) ownedPredictions.delete(predictionId);
  } catch (error) {
    console.error('Replicate poll prediction failed:', error.message);
    res.status(502).json({ error: 'Could not check generation status. Please retry.' });
  }
});

app.get('/api/health', (_req, res) => res.json({ ok: true, generationEnabled: enabled && Boolean(replicateToken) }));
app.use(express.static(path.join(__dirname)));
app.get('*', (_req, res) => res.sendFile(path.join(__dirname, 'index.html')));
app.listen(port, () => console.log(`Dynamik is running at http://localhost:${port}`));
