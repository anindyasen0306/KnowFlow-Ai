# KnowFlow AI

A document assistant with page citations, PDF preview, saved conversations and an inspector for vector, BM25 and hybrid retrieval. Start with **DEPLOY.md** for Vercel + Render.

## Design

React, TypeScript and Vite run on Vercel. Managed Neon Auth provides the browser session. FastAPI on Render checks signed EdDSA tokens against the configured Neon branch, including issuer, audience, expiry, subject and verified email. The server ignores DEV_MODE. Only the authenticated subject identifies the owner.

PyMuPDF extracts text page by page. Each 180-word chunk overlaps the next by 35 words. MiniLM creates normalized 384-dimensional embeddings. PostgreSQL with pgvector ranks owned chunks by cosine similarity. BM25 ranks matching keywords in the same user's corpus. Hybrid mode combines the top 30 from each list with reciprocal rank fusion (constant 60). Exact duplicate chunks are removed. Optional cross-encoder reranking precedes top-K selection. Short follow-ups containing pronouns can include the preceding question in retrieval. This is a heuristic.

The API sends up to six previous messages, retrieved excerpts and the question to Groq. Answers stream over HTTP as SSE. Each saved answer has its own citation metadata. Clicking a citation opens the source page. Removing a document deletes its indexed chunks and database PDF via cascading foreign keys. Saved chat answers and their excerpts remain. Do not upload confidential material to a public demo.

## Local development

Use Node 24 and Python 3.12. Copy each .env.example to .env within its own folder. Use the same Neon Auth URL on both sides. Run backend/schema.sql in Neon before starting. Keep secrets out of VITE_ variables.

    npm ci
    npm run dev -- --host localhost

Second terminal, starting at repository root:

    cd backend
    python3 -m venv .venv
    source .venv/bin/activate
    python -m pip install -r requirements.txt
    python models.py
    python -m uvicorn app.main:app --reload --port 8000

Visit http://localhost:5173 and http://localhost:8000/docs. The setup script downloads quantized MiniLM models for ONNX Runtime. Production builds require both frontend environment variables with HTTPS URLs. Run npm run build at the root and python -m pytest -q inside backend.

## Retrieval benchmark

In a dedicated empty test account upload samples/Pilot.pdf with its original filename. Run python benchmark.py TEST_USER_ID from backend in a trusted local environment with database credentials. Use the test user's Neon ID, never a JWT. This local, read-only maintenance script directly queries PostgreSQL. It compares four retrieval modes on four labeled questions, reporting Precision, Recall, Hit Rate and reciprocal rank at 2 plus average retrieval time. The first call can include model initialization. This small fixture is a functional check. No real-world quality scores or RAGAS results are claimed.

## Limitations

The current implementation targets a small demo corpus. BM25 and vector ranking load all of an owner's chunks per query. Long chunks can be truncated by MiniLM. No OCR. Each file must be a text PDF within 20 MiB, 150 pages and 600 chunks. New original PDFs consume Neon storage. The app uses one CPU inference slot per worker and allows 12 upload/chat attempts per user per minute in process. Before opening registration broadly add request-size enforcement upstream, durable quotas, abuse monitoring, backups, retention controls and budget alerts. Logout ends the session but an already issued JWT may remain valid until expiry.
