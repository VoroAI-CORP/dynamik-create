# Dynamik

Dynamik is a dark, purple-glow creative studio for AI image and video creation. It includes a responsive signup/login flow, first-time onboarding, a personalized dashboard, creator controls, a gallery, announcements, profile settings, and plans.

## Run the app locally

Install Node.js 20 or newer. From PowerShell in the repository folder:

```powershell
npm install
```

In Cloudflare, find your Account ID and create an API token with permission to run Workers AI. Create or edit `.env` beside `server.js`:

```dotenv
CLOUDFLARE_ACCOUNT_ID=your_cloudflare_account_id
CLOUDFLARE_API_TOKEN=your_cloudflare_api_token
DYNAMIK_GENERATION_ENABLED=true
PORT=3000
NODE_ENV=development
```

Replace both placeholders with the values from your Cloudflare account. Keep `.env` private; never commit it or put the token in frontend code. Start the server:

```powershell
npm start
```

Open **http://localhost:3000**. Do not open `index.html` directly; generation needs the Node server. Check **http://localhost:3000/api/health**; generation is configured when `generationEnabled` is `true`.

## Generation providers

Dynamik uses Cloudflare Workers AI's `@cf/stabilityai/stable-diffusion-xl-base-1.0` model for text-to-image requests. Cloudflare Workers AI does not provide text-to-video generation in this integration; selecting video returns a clear unsupported message. The Workers AI free allowance and billing rules may change, so check Cloudflare's [current pricing documentation](https://developers.cloudflare.com/workers-ai/platform/pricing/) before use. This app does not intentionally enable overage billing; review Cloudflare account settings and usage limits yourself.

Generated images are temporarily held in server memory and served only to the browser that requested them. They expire after one hour and are lost if the server restarts. The browser gallery stores links, not durable image files.

## Important security / deployment notes

The current signup/login and onboarding still use browser `localStorage`; they are a demo UI, **not secure production authentication**. The API adds a short-lived, HTTP-only browser identifier and rate limits generation, but this is not a substitute for real accounts, billing/quotas, moderation, durable storage, or a full authenticated backend. Before making generation publicly available, integrate trusted authentication and enforce user-level authorization and quotas server-side. Deploy the Node server (GitHub Pages cannot run this backend), configure `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`, and `DYNAMIK_GENERATION_ENABLED=true` as private host environment variables, and use HTTPS.

## Included screens

- Create account and log in, with first-time onboarding and a login transition
- Personalized dashboard with image/video creation
- Prompt, style, aspect ratio/duration, and quality controls
- My creations, announcements, settings, and plan information
- Responsive layouts for desktop and mobile
