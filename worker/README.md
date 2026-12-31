# Hive Modded MC — Large Modpack Storage & Background Worker Setup

Vercel has a **4.5 MB request body limit** and short serverless timeouts, and Supabase Free Tier limits individual files to **50 MB** with **5 GB/mo egress**.  
To support multi-gigabyte modpacks reliably, the platform uses:

1. **Cloudflare R2** (Recommended — **10 GB free storage, $0 egress**) or **Backblaze B2** (**10 GB free storage, S3-compatible**) for direct browser-to-storage multipart uploads.
2. **This standalone background worker** (`worker/`) to extract multi-GB ZIPs, compute SHA-256 checksums, upload individual files to R2/B2, and generate `manifest.json` outside Vercel.

## Step 1: Create a Cloudflare R2 Bucket (Recommended)
1. Go to Cloudflare Dashboard → **R2 Object Storage** → **Create bucket** (`hive-modpacks`).
2. Under **Settings → Public Access**, enable **R2.dev subdomain** or connect a custom domain like `https://cdn.hivemodded.ge`.
3. Under **Settings → CORS Policy**, add:
```json
[
  {
    "AllowedOrigins": ["https://hivemmc.vercel.app", "http://localhost:3000"],
    "AllowedMethods": ["GET", "PUT", "HEAD"],
    "AllowedHeaders": ["*"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3600
  }
]
```
> **Important:** `ExposeHeaders: ["ETag"]` is required so the browser can complete multipart uploads.

4. Create an **R2 API Token** with **Object Read & Write** permissions for `hive-modpacks`. Copy:
   - Account ID → Endpoint: `https://<ACCOUNT_ID>.r2.cloudflarestorage.com`
   - Access Key ID
   - Secret Access Key

*(Backblaze B2 works identically with `MODPACK_STORAGE_PROVIDER=b2`, endpoint `https://s3.<region>.backblazeb2.com`, and region `<region>`.)*

## Step 2: Run Database Migration 015
Run `supabase/migrations/20261231000015_modpack_jobs_and_r2.sql` in the Supabase SQL Editor.

## Step 3: Add Environment Variables in Vercel
```env
MODPACK_STORAGE_PROVIDER=r2
MODPACK_S3_ENDPOINT=https://<ACCOUNT_ID>.r2.cloudflarestorage.com
MODPACK_S3_REGION=auto
MODPACK_S3_BUCKET=hive-modpacks
MODPACK_S3_ACCESS_KEY_ID=<ACCESS_KEY_ID>
MODPACK_S3_SECRET_ACCESS_KEY=<SECRET_ACCESS_KEY>
MODPACK_PUBLIC_BASE_URL=https://cdn.hivemodded.ge
MODPACK_WORKER_WEBHOOK_URL=https://your-worker-url.up.railway.app/trigger
MODPACK_WORKER_SECRET=<LONG_RANDOM_SECRET>
```

## Step 4: Deploy the Background Worker
Deploy `worker/` using the included `Dockerfile` on **Railway**, **Render**, **Fly.io**, or your **Minecraft VPS**:
```bash
cd worker
cp .env.example .env
# Fill in SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and the R2/B2 vars
npm install
npm start
```
Or with Docker:
```bash
docker build -t hive-modpack-worker ./worker
docker run -d --restart unless-stopped --env-file ./worker/.env -p 8787:8787 hive-modpack-worker
```
