# opti-mize

Mobile-first web app (PWA) connecting optical clinics / ophthalmologists with external optical labs using **Convex** (real-time database & auth) and **Cloudflare R2** (`10 GB` free storage, zero egress for compressed Rx photos).

## Workflow

1. **1-Tap Rx Photo Snap:** Doctors snap the handwritten prescription straight from their phone camera (`<input capture="environment">`). Browser compression automatically scales images to `<= 1440px` WebP (with JPEG fallback) — typically `80–160 KB`.
2. **Real-Time Multi-Tenant Isolation:**
   - Clinics view only their own orders and connected partner optical labs.
   - Partner optical labs view only jobs routed to their `labOrgId`.
3. **Two Clear Order States:** **Production** -> **Dispatched**, synced live over Convex WebSockets, plus a **Flag Unclear Rx** loop if a lab needs a sharper re-snap.
4. **Invite-Gated Security (`@convex-dev/auth`):**
   - Supports **Google OAuth** and **Username + Password**.
   - First user registers the clinic (`bootstrapClinic`) and receives an admin role + optional starter Lab invite code.
   - Subsequent doctors and optical labs cannot self-select roles: they must redeem a `DOC-XXXXXX` / `LAB-XXXXXX` invite code or submit an approval request for the clinic admin.

---

## Setup Instructions

### 1. Install dependencies & initialize Convex

```bash
npm install
npx convex dev
```

When prompted by `npx convex dev`, create or link a Convex project. Convex writes `VITE_CONVEX_URL` into `.env.local` and regenerates typed files in `convex/_generated/`.

### 2. Configure Google OAuth (Convex Environment Variables)

1. In Google Cloud Console -> APIs & Services -> Credentials, create an OAuth 2.0 Web Client ID.
2. Add your **Authorized redirect URI** (replace `<your-deployment>` with your `.convex.site` deployment host from `.env.local` / Convex Dashboard):
   ```
   https://<your-deployment>.convex.site/oauth/google/callback
   ```
3. Push the credentials + frontend origin into Convex env vars (`SITE_URL` allows production OAuth redirect back to your deployed frontend; `localhost:5173` and `localhost:4173` are already allowed in `convex/auth.ts`):
   ```bash
   npx convex env set AUTH_GOOGLE_CLIENT_ID "your-client-id.apps.googleusercontent.com"
   npx convex env set AUTH_GOOGLE_CLIENT_SECRET "your-client-secret"
   npx convex env set SITE_URL "https://your-production-domain.com"
   ```

### 3. Configure Cloudflare R2 (10 GB Free Photo Storage)

> If `R2_*` variables are not set yet, `convex/r2.ts` automatically falls back to Convex built-in dev storage (`1 GB` free) so you can test the entire app right away.

When ready for Cloudflare R2:
1. Create a bucket (e.g., `optimize-rx`) in Cloudflare R2.
2. Under **Bucket Settings -> CORS Policy**, allow browser uploads and downloads:
   ```json
   [
     {
       "AllowedOrigins": [
         "http://localhost:5173",
         "https://your-production-domain.com"
       ],
       "AllowedMethods": ["GET", "PUT", "HEAD"],
       "AllowedHeaders": ["*"],
       "ExposeHeaders": ["ETag"],
       "MaxAgeSeconds": 3600
     }
   ]
   ```
3. Create an R2 API Token with **Object Read & Write** permissions on that bucket, then set:
   ```bash
   npx convex env set R2_ENDPOINT "https://<ACCOUNT_ID>.r2.cloudflarestorage.com"
   npx convex env set R2_ACCESS_KEY_ID "your_r2_access_key_id"
   npx convex env set R2_SECRET_ACCESS_KEY "your_r2_secret_access_key"
   npx convex env set R2_BUCKET "optimize-rx"
   # Optional if you expose a custom public/CDN domain for GETs instead of signed URLs:
   # npx convex env set R2_PUBLIC_URL "https://rx.yourdomain.com"
   ```

### 4. Run Locally

```bash
# Terminal 1: Convex backend watcher
npx convex dev

# Terminal 2: Vite frontend
npm run dev
```

Or check TypeScript & build output:

```bash
npx tsc -p convex/tsconfig.json --noEmit
npm run typecheck
npm run build
```

### 5. Branches

- `main`: active development branch (`npx convex dev` / preview testing)
- `deploy`: production branch for automated builds/deploys (merge/fast-forward from `main` when ready to release)
