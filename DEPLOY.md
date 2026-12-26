# Deploy KnowFlow today

Keep credentials in hosting environment variables. Never commit secrets.

## 1. Prepare Neon

Open the correct branch in Neon SQL Editor and execute all of backend/schema.sql once, even for an existing KnowFlow database. It adds document_files and indexes without dropping old tables or changing ownership. Existing disk-only PDFs need re-upload for cloud preview. Rows owned by local-demo stay separate. Before using a populated database back it up and confirm its schema matches the script.

Enable Managed Better Auth with verified email and email OTP. Copy the full branch Auth URL, including its path. Use the same branch for auth and database. Keep the PostgreSQL connection string with SSL enabled and the Groq API key private.

## 2. Push this folder to GitHub

Create an empty private repository, extract the ZIP and open a terminal inside the folder containing package.json. Use your own GitHub URL in the last command block.

    git init -b main
    git add .
    git status --short

Only example env files and the two synthetic PDFs should be included. Check that no keys or private data are staged.

    git commit -m "Prepare KnowFlow for Vercel and Render"
    git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git
    git push -u origin main

## 3. Render backend

Go to https://dashboard.render.com → New → Web Service. Connect this repository. Use Docker, branch main, root directory backend, Dockerfile ./Dockerfile relative to that root, context . and health check /health. Leave custom start commands empty. The image starts one worker on the platform PORT. The build downloads both quantized ONNX models. Allow time and sufficient memory. Review pricing before provisioning. A small free instance can run out of memory. Optional render.yaml selects a free instance. Use manual Web Service setup to choose your own plan. Use one setup method only.

Set these Render environment variables:

| Variable | Value |
| --- | --- |
| DATABASE_URL | Neon PostgreSQL connection string with SSL |
| NEON_AUTH_URL | Full Neon Auth URL, including the branch path |
| GROQ_API_KEY | Private Groq key |
| FRONTEND_ORIGINS | Exact Vercel URL without trailing slash. Use https://pending.invalid until the URL exists |
| GROQ_MODEL | Optional, defaults to openai/gpt-oss-20b |

No DEV_MODE setting is used. The API derives JWKS, issuer and audience from NEON_AUTH_URL. Previous separate JWT settings work locally if NEON_AUTH_URL is absent. No persistent Render disk required for new uploads.

After deployment visit https://YOUR-SERVICE.onrender.com/health. Expect {"status":"ok"}. This proves the process is running. Use the tests below to verify dependencies.

## 4. Vercel frontend

At https://vercel.com/new import the same repo, framework Vite, root ./ (the folder containing package.json), Node 24.x. vercel.json configures npm ci, npm run build, dist and SPA refresh routing. Set both variables BEFORE deploying.

| Variable | Value |
| --- | --- |
| VITE_API_URL | https://YOUR-SERVICE.onrender.com without /docs or /api |
| VITE_NEON_AUTH_URL | Same full URL as Render NEON_AUTH_URL |

Deploy and copy the stable production origin. Add it to the Neon Auth trusted domains for this branch. Set Render FRONTEND_ORIGINS to that exact HTTPS origin and save/redeploy Render. Separate additional approved origins with commas. Avoid wildcards. The browser contacts Render directly. If a VITE_ value changes, redeploy Vercel.

## 5. Verify before sharing

    API=https://YOUR-SERVICE.onrender.com
    curl -i "$API/health"
    curl -i "$API/documents"
    curl -i "$API/conversations"

Expect 200, 401, 401. In a normal browser sign in as A, upload samples/Pilot.pdf and ask for the lab location and code. Check Jaipur and ALPHA-7829, the citation and page 1. Copy the document preview and chat page URLs. Reload both. In a separate private window use B and upload samples/Second.pdf. Verify B only sees B's files and chats. Opening A's links as B must not return A's document or conversation. Inspect the network status for 404. Check retrieved excerpts for B's question about the lab. They must exclude A's content. Check B's own code BETA-3147. Sign out and revisit /chat. Confirm redirect to /auth. Restart the backend and check PDF preview again.

## Troubleshooting

- 401 when signed in: compare Auth URLs and branch, verify email, sign in again. Never paste credentials into a public decoder.
- 403: confirm the Neon account has verified email and the JWT includes emailVerified=true.
- CORS: compare the browser origin with FRONTEND_ORIGINS and the Neon allowlist.
- 500 during upload: confirm schema.sql ran on the same database and check storage. Review Render logs without exposing secrets.
- 429: wait for the current inference or minute window to finish.
- Pending model build or memory error: inspect Docker logs for Hugging Face connectivity and available RAM. Review any cost change first.
