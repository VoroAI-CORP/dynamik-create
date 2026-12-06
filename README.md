# Dynamik

Dynamik is a dark, purple-glow creative studio for AI image and video creation. It includes a responsive signup/login flow, first-time onboarding, a personalized dashboard, creator controls, a gallery, announcements, profile settings, and plans.

## Run the app locally

This app now has a Node.js backend. Install Node.js 20 or newer, then in PowerShell from the repository folder:

```powershell
npm install
Copy-Item .env.example .env
notepad .env
```

In `.env`, add a Replicate API token from your Replicate account and change `DYNAMIK_GENERATION_ENABLED=false` to `DYNAMIK_GENERATION_ENABLED=true`. Keep `.env` private; never commit or paste your provider token into frontend code or GitHub. Start the app:

```powershell
npm start
```

Open **http://localhost:3000**. Do not use `start .\\index.html` for AI generation; opening the HTML as a file has no backend/API. The old local static-server instructions are not sufficient for generation.

## Generation providers

The server submits prompts to Replicate, then polls the provider for completed results. The default allowlisted models are [FLUX Schnell](https://replicate.com/black-forest-labs/flux-schnell) for images and [LTX Video](https://replicate.com/lightricks/ltx-video) for videos. Model availability, account access, pricing, and input schemas can change; confirm them in the provider dashboard before production. Video generation may take several minutes and can incur provider charges. The demo limits generation requests by IP and never sends the provider token to the browser.

Generated results are displayed in the browser and saved as links in that browser's local gallery. Provider output links may expire; download important results. This prototype does not store generated files durably.

## Important security / deployment notes

The current signup/login and onboarding still use browser `localStorage`; they are a demo UI, **not secure production authentication**. The API adds a short-lived, HTTP-only browser identifier and rate limits generation, but this is not a substitute for real accounts, billing/quotas, moderation, durable storage, or a full authenticated backend. Before making generation publicly available, integrate a trusted authentication provider and enforce user-level authorization and quotas server-side. Deploy the Node server (GitHub Pages cannot run this backend), configure `REPLICATE_API_TOKEN` and `DYNAMIK_GENERATION_ENABLED=true` as private host environment variables, and use HTTPS.

## Included screens

- Create account and log in, with first-time onboarding and a login transition
- Personalized dashboard with image/video creation
- Prompt, style, aspect ratio/duration, and quality controls
- My creations, announcements, settings, and plan information
- Responsive layouts for desktop and mobile
