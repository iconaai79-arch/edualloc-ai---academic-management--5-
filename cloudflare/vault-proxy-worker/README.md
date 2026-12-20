# EduAI Studio Cloud Vault — Branded Download Proxy Worker

Serves **private, expiring, payment-gated** Studio Cloud Vault downloads and previews from your own domain (e.g. `https://files.eduai.co.ke`) so clients never see `*.r2.cloudflarestorage.com`.

- **Zero egress fees** (streams directly from Cloudflare R2)
- **No 4.5 MB Vercel payload limit** (supports huge JPEGs and 500 MB+ RAW files)
- **Private & expiring** (verifies HMAC-SHA256 signature + expiration timestamp)

## Setup (5 minutes in Cloudflare Dashboard)

1. **Create the Worker**
   - Go to **Cloudflare Dashboard → Workers & Pages → Create → Create Worker**
   - Name it `eduai-vault-proxy` and click **Deploy**
   - Click **Edit code**, replace everything with [`worker.js`](./worker.js), and click **Deploy**

2. **Bind your R2 bucket**
   - Go to the Worker → **Settings → Bindings → Add → R2 bucket**
   - Variable name: **`VAULT_BUCKET`**
   - R2 bucket: **`eduai-studio-vault`**
   - Save / Deploy

3. **Generate & set your shared secret**
   - Run locally: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
   - Go to the Worker → **Settings → Variables and Secrets → Add**
   - Type: **Secret**
   - Name: **`PROXY_SECRET`**
   - Value: paste the generated hex string

4. **Attach your branded domain**
   - Go to the Worker → **Settings → Domains & Routes → Add → Custom Domain**
   - Enter e.g. **`files.eduai.co.ke`** (must be in your Cloudflare DNS zone)
   - Verify it responds with `{"ok":true,"bucketBound":true,"secretSet":true}` at:
     `https://files.eduai.co.ke/health`

5. **Connect Vercel**
   - In **Vercel → Project Settings → Environment Variables**, add:
     - `VAULT_PROXY_URL` = `https://files.eduai.co.ke`
     - `VAULT_PROXY_SECRET` = *(the exact same hex string from step 3)*
   - Redeploy Vercel.

Once those two Vercel variables are set, `api/photo-vault.ts` automatically stops returning `*.r2.cloudflarestorage.com` URLs and serves signed `https://files.eduai.co.ke/d/...` links instead.
