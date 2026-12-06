# Firebase Hosting + Cloud Run deployment

This app has both a frontend and a Node/Express API. Firebase Hosting alone cannot run `server.js`, so this setup deploys the Express app to Cloud Run and uses Firebase Hosting rewrites to route browser requests to that service. The Cloud Run service serves the app's static files and handles `/api` requests.

## Before you start

- A Google account with a Firebase project and a billing-enabled Google Cloud project. Cloud Run may incur charges.
- Node.js 20 or newer, Google Cloud CLI (`gcloud`), and Firebase CLI (`firebase`). Install the Firebase CLI with `npm install -g firebase-tools` if needed.
- A Cloudflare Workers AI Account ID and API token. Never commit these values or put them in frontend code.

## 1. Select the Firebase project

Create a project in the [Firebase Console](https://console.firebase.google.com/) or use an existing one. In PowerShell, authenticate and select the same Google Cloud project:

```powershell
gcloud auth login
gcloud config set project YOUR_FIREBASE_PROJECT_ID
firebase login
firebase use --add
```

When `firebase use --add` prompts you, select the same project and choose a local alias such as `default`. This creates a local `.firebaserc` mapping; do not commit it unless you intentionally want to share a project ID.

## 2. Enable Google Cloud services

```powershell
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com secretmanager.googleapis.com firebasehosting.googleapis.com
```

If prompted, enable billing for the Google Cloud project. Cloud Run and Cloud Build usage can be billable.

## 3. Store the Cloudflare credentials as secrets

In Google Cloud Console, open **Security → Secret Manager** and create secrets named `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`. Add each value directly in the console; do not put real credentials in source files or command history.

Before deploying, grant the Cloud Run service identity access to these secrets (`Secret Manager Secret Accessor` on each secret). You can find the service identity in Google Cloud Console under **IAM & Admin → Service Accounts**. If the `dynamik-create` service does not exist yet, deploy it once without the secret bindings, then grant the permission and add the secret bindings in the next step.

## 4. Deploy the Express app to Cloud Run

From the repository folder:

```powershell
gcloud run deploy dynamik-create --source . --region us-central1 --allow-unauthenticated --set-env-vars "NODE_ENV=production,DYNAMIK_GENERATION_ENABLED=true" --set-secrets "CLOUDFLARE_ACCOUNT_ID=CLOUDFLARE_ACCOUNT_ID:latest,CLOUDFLARE_API_TOKEN=CLOUDFLARE_API_TOKEN:latest"
```

If the first deployment fails because the secrets are not yet accessible, deploy once without `--set-secrets`, grant the service identity Secret Manager access, then run the command again with the secret bindings. Keep the service public because the browser calls it through Firebase Hosting; the app's demo login is not production authentication.

The `firebase.json` rewrites currently expect Cloud Run service `dynamik-create` in `us-central1`. If you deploy to another region or name, update both rewrite entries to match before deploying Hosting.

## 5. Deploy Firebase Hosting

```powershell
firebase deploy --only hosting
```

Open the Hosting URL printed by Firebase CLI. The `/api/health` endpoint should report `generationEnabled: true` and `provider: "Cloudflare Workers AI"`.

## Important limitations before public launch

- The app's login is a browser-only demo, not secure authentication. The API also uses an in-memory rate limit; that limit is not shared across Cloud Run instances.
- Generated image bytes are stored in server memory for up to one hour. Cloud Run can route later requests to a different instance or restart an instance, so an image may become unavailable before then. For reliable use, move generated image storage to Cloud Storage (or another durable store) and add real authentication, per-user quotas, and abuse controls before sharing publicly.
- The current video-generation mode is not supported by this Cloudflare integration.
- Review Cloudflare Workers AI limits and Google Cloud billing before enabling public generation. Never expose or commit the Cloudflare token.
