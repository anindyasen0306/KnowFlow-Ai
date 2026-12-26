import { authClient } from "./neon";

export type DocumentRecord = {
  id: string;
  name: string;
  pages: number;
  created_at: string;
};

export type Conversation = { id: string; title: string };

export type Source = {
  source: number;
  document_id: string;
  name: string;
  page: number;
  content: string;
  similarity: number;
  bm25_score?: number;
  rrf_score?: number;
  rerank_score?: number;
};

export type Message = {
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
  retrieval_ms?: number | null;
};

export type Strategy = "hybrid" | "vector" | "keyword";

export type ChatEvent =
  | {
      type: "sources";
      sources: Source[];
      retrieval_ms: number;
      conversation_id: string;
    }
  | { type: "token" | "error"; text: string }
  | { type: "done" };
const base = (import.meta.env.VITE_API_URL || "http://localhost:8000").replace(
  /\/$/,
  "",
);
if (import.meta.env.PROD && !base.startsWith("https://"))
  throw new Error("Set VITE_API_URL to the HTTPS backend URL.");

export async function api(
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  const headers = new Headers(init.headers);
  const { data, error } = await authClient.getSession();
  const token = data?.session?.token;
  if (error || !data?.user?.emailVerified || !token) {
    window.dispatchEvent(new Event("knowflow:expired"));
    throw new Error("Sign in again to access your workspace.");
  }
  if (token.split(".").length !== 3)
    throw new Error("No session JWT received. Check Neon Auth settings.");
  headers.set("Authorization", `Bearer ${token}`);
  const response = await fetch(base + path, { ...init, headers });
  if (response.status === 401) {
    window.dispatchEvent(new Event("knowflow:expired"));
    throw new Error(
      "Session rejected. Sign in again or verify the API issuer and audience.",
    );
  }
  if (!response.ok) {
    const body = await response.text();
    let detail = body;
    try {
      const parsed = JSON.parse(body);
      if (typeof parsed.detail === "string") detail = parsed.detail;
    } catch {
      /* Plain-text error body */
    }
    throw new Error(`${response.status}: ${detail}`);
  }
  return response;
}

export async function get<T>(path: string): Promise<T> {
  return (await api(path)).json() as Promise<T>;
}

export async function streamChat(
  payload: object,
  onEvent: (event: ChatEvent) => void,
) {
  const response = await api("/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.body) throw new Error("Streaming response unavailable");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let completed = false;

  function consume(part: string) {
    const data = part
      .split("\n")
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trimStart())
      .join("\n");
    if (!data) return;
    const event = JSON.parse(data) as ChatEvent;
    if (event.type === "error") throw new Error(event.text);
    if (event.type === "done") completed = true;
    onEvent(event);
  }
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split(/\r?\n\r?\n/);
      buffer = parts.pop() || "";
      for (const part of parts) consume(part);
    }
    buffer += decoder.decode();
    if (buffer.trim()) consume(buffer);
    if (!completed) throw new Error("Response ended before completion");
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
