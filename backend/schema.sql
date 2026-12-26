CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS documents (
    id text PRIMARY KEY,
    owner text NOT NULL,
    name text NOT NULL,
    pages integer NOT NULL,
    created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS chunks (
    id bigserial PRIMARY KEY,
    document_id text REFERENCES documents(id) ON DELETE CASCADE,
    page integer NOT NULL,
    content text NOT NULL,
    embedding vector(384) NOT NULL
);

CREATE INDEX IF NOT EXISTS documents_owner ON documents(owner);

CREATE INDEX IF NOT EXISTS chunks_document ON chunks(document_id);

CREATE TABLE IF NOT EXISTS conversations (
    id text PRIMARY KEY,
    owner text NOT NULL,
    title text NOT NULL,
    created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS messages (
    id bigserial PRIMARY KEY,
    conversation_id text REFERENCES conversations(id) ON DELETE CASCADE,
    role text NOT NULL,
    content text NOT NULL
);

ALTER TABLE messages ADD COLUMN IF NOT EXISTS sources jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS retrieval_ms integer;

-- Store new PDF originals with their owning document. Existing rows are untouched.

CREATE TABLE IF NOT EXISTS document_files (
    document_id text PRIMARY KEY REFERENCES documents(id) ON DELETE CASCADE,
    pdf bytea NOT NULL
);

CREATE INDEX IF NOT EXISTS conversations_by_owner ON conversations(owner, created_at DESC);

CREATE INDEX IF NOT EXISTS messages_conversation ON messages(conversation_id, id);
