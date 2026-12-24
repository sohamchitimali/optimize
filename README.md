# opti-mize

Mobile-first web app (PWA) connecting optical clinics / ophthalmologists with external optical labs using **Convex** (real-time database), **WorkOS AuthKit** (authentication), and **Cloudflare R2** (`10 GB` free storage, zero egress for compressed Rx photos).

## Workflow

1. **1-Tap Rx Photo Snap:** Doctors snap the handwritten prescription straight from their phone camera (`<input capture="environment">`). Browser compression scales images to `<= 1440px` WebP (with JPEG fallback) — typically `80–160 KB`.
2. **Real-Time Multi-Tenant Isolation:**
   - Clinics view only their own orders and connected partner optical labs.
   - Partner optical labs view only jobs routed to their `labOrgId`.
3. **Two Clear Order States:** **Production** -> **Dispatched**, synced live over Convex WebSockets, plus a **Flag Unclear Rx** loop if a lab needs a sharper re-snap.
4. **Invite-Gated Security (WorkOS AuthKit + Convex RBAC):**
   - Users authenticate through **WorkOS AuthKit** (Google OAuth, Email/Password, Magic Auth).
   - First user registers the clinic (`bootstrapClinic`) and receives an admin role + optional starter Lab invite code.
   - Subsequent doctors and optical labs cannot self-select roles: they redeem a `DOC-XXXXXX` / `LAB-XXXXXX` invite code or request admin approval.

---

## Setup Instructions

### 1. Install dependencies & configure WorkOS AuthKit

1. In the [WorkOS Dashboard](https://dashboard.workos.com):
   - Copy your **Client ID** (`client_...`) from **API Keys / Overview**.
   - Under **Redirects**, add **Redirect URIs**:
     - Local dev: `http://localhost:5173/callback`
     - Production: `https://your-production-domain.com/callback`
   - Under **Redirects**, set **Initiate login URI** (optional): `http://localhost:5173/login` (and prod `/login`).
   - Under **Authentication -> Sessions -> CORS**, allow `http://localhost:5173` and your production origin.
2. Add your WorkOS + Convex dev variables in `.env.local`:
   ```env
   CONVEX_DEPLOYMENT=dev:focused-rook-323
   VITE_CONVEX_URL=https://focused-rook-323.convex.cloud
   VITE_WORKOS_CLIENT_ID=client_...
   ```

### 2. Configure Convex Dev & Production Deployments

```bash
npm install
npx convex login

# Dev deployment (focused-rook-323)
npx convex env set WORKOS_CLIENT_ID "client_..."
npx convex dev --once

# Prod deployment (laudable-tiger-59)
npx convex env set --prod WORKOS_CLIENT_ID "client_..."
npx convex deploy
```

*(If you configure a custom WorkOS Authentication API domain later, also set `VITE_WORKOS_API_HOSTNAME` on the frontend and `WORKOS_API_HOSTNAME` in Convex.)*

### 3. Configure Cloudflare R2 (10 GB Free Photo Storage)

> If `R2_*` variables are not set yet, `convex/r2.ts` automatically falls back to Convex built-in storage so you can test the app right away.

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
   # Use `--prod` as well to apply on laudable-tiger-59
   ```

### 4. Branches (`main` = Dev, `deploy` = Prod)

- `main`: active development branch (`focused-rook-323`)
- `deploy`: production branch (`laudable-tiger-59`)

For Cloudflare Pages:
- **Production branch:** `deploy`
- **Build output directory:** `dist`
- **Build command:**
  ```sh
  if [ "$CF_PAGES_BRANCH" = "deploy" ]; then npx convex deploy --cmd 'npm run build' --cmd-url-env-var-name VITE_CONVEX_URL; else npm run build; fi
  ```
- **Production env vars:** `CONVEX_DEPLOY_KEY` (from `laudable-tiger-59`), `VITE_WORKOS_CLIENT_ID`
- **Preview env vars (`main`):** `VITE_CONVEX_URL=https://focused-rook-323.convex.cloud`, `VITE_WORKOS_CLIENT_ID`
