# Dynamik

Dynamik is a dark, purple-glow creative studio for AI image and video creation. It includes a responsive signup/login flow, first-time onboarding, a personalized dashboard, creator controls, a gallery, announcements, profile settings, and plans.

## Run the app locally

This app uses a Node.js server. Install Node.js 20 or newer. From PowerShell in the repository folder:

```powershell
npm install
```

Create a fal.ai account and API key from your fal.ai dashboard. Then create or edit `.env` beside `server.js`:

```dotenv
FAL_KEY=your_fal_api_key_here
DYNAMIK_GENERATION_ENABLED=true
PORT=3000
NODE_ENV=development
```

Replace the placeholder with your actual fal.ai key. Keep it private; never commit `.env` or put the key in frontend code. Start the server:

```powershell
npm start
```

Open **http://localhost:3000**. Do not open `index.html` directly; AI generation needs the Node server. Check **http://localhost:3000/api/health**; generation is configured when `generationEnabled` is `true`.

## Generation providers

Dynamik submits image requests to [fal-ai/flux/schnell](https://fal.ai/models/fal-ai/flux/schnell) and video requests to [bytedance/seedance-2.0/text-to-video](https://fal.ai/models/bytedance/seedance-2.0/text-to-video) using fal.ai's queue API. Model availability, account access, pricing, and input schemas can change; confirm them in fal.ai's dashboard before production. Video generation may take several minutes and can incur usage charges. The server keeps the fal.ai key private and limits generation requests in this demo.

Generated results are displayed in the browser and saved as links in that browser's local gallery. Provider output links may expire; download important results. This prototype does not store generated files durably.

## Important security / deployment notes

The current signup/login and onboarding still use browser `localStorage`; they are a demo UI, **not secure production authentication**. The API adds a short-lived, HTTP-only browser identifier and rate limits generation, but this is not a substitute for real accounts, billing/quotas, moderation, durable storage, or a full authenticated backend. Before making generation publicly available, integrate trusted authentication and enforce user-level authorization and quotas server-side. Deploy the Node server (GitHub Pages cannot run this backend), configure `FAL_KEY` and `DYNAMIK_GENERATION_ENABLED=true` as private host environment variables, and use HTTPS.

## Included screens

- Create account and log in, with first-time onboarding and a login transition
- Personalized dashboard with image/video creation
- Prompt, style, aspect ratio/duration, and quality controls
- My creations, announcements, settings, and plan information
- Responsive layouts for desktop and mobile
