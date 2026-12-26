import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams, useNavigate } from "react-router-dom";
import {
  ArrowUp,
  Plus,
  FileText,
  SlidersHorizontal,
  Workflow,
  LoaderCircle,
  Copy,
  Check,
} from "lucide-react";
import { get, streamChat } from "../lib/api";
import type { Message, Source, Strategy } from "../lib/api";
import { useWorkspace } from "../lib/workspace";
import { Markdown } from "../components/common/Markdown";

export function Chat() {
  const { docs, refresh } = useWorkspace();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const selected = params.get("id");
  const [cid, setCid] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [strategy, setStrategy] = useState<Strategy>("hybrid");
  const [topK, setTopK] = useState(5);
  const [rerank, setRerank] = useState(true);
  const [inspected, setInspected] = useState<number | null>(null);
  const [copied, setCopied] = useState<number | null>(null);

  const scroll = useRef<HTMLDivElement>(null);

  const generation = useRef(0);

  const active = useRef(true);

  const skipLoad = useRef<string | null>(null);

  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);

  useEffect(() => {
    if (selected && skipLoad.current === selected) {
      skipLoad.current = null;
      return;
    }
    generation.current++;
    setBusy(false);
    let live = true;
    setCid(selected);
    setMessages([]);
    setInspected(null);
    setError("");
    if (!selected) {
      setLoading(false);
      return;
    }
    setLoading(true);
    void get<Message[]>(`/conversations/${selected}`)
      .then((m) => {
        if (live) setMessages(m);
      })
      .catch((e) => {
        if (live) setError(String(e));
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [selected]);

  useEffect(() => {
    if (scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight;
  }, [messages]);
  const last = messages.findLastIndex((m) => m.role === "assistant");
  const inspectedMessage = messages[inspected ?? last];
  const sources = inspectedMessage?.sources || [];

  function openSource(s: Source) {
    navigate(`/documents/${s.document_id}?page=${s.page}`);
  }

  async function ask() {
    const text = question.trim();
    if (!text || busy || loading) return;
    const run = ++generation.current;
    setQuestion("");
    setBusy(true);
    setError("");
    setInspected(null);
    setMessages((old) => [
      ...old,
      { role: "user", content: text },
      { role: "assistant", content: "", sources: [] },
    ]);
    try {
      await streamChat(
        { question: text, strategy, top_k: topK, rerank, conversation_id: cid },
        (event) => {
          if (!active.current || run !== generation.current) return;
          if (event.type === "sources") {
            setCid(event.conversation_id);
            if (!selected) {
              skipLoad.current = event.conversation_id;
              setParams({ id: event.conversation_id }, { replace: true });
            }
            setMessages((old) =>
              old.map((m, i) =>
                i === old.length - 1
                  ? {
                      ...m,
                      sources: event.sources,
                      retrieval_ms: event.retrieval_ms,
                    }
                  : m,
              ),
            );
          }
          if (event.type === "token")
            setMessages((old) =>
              old.map((m, i) =>
                i === old.length - 1
                  ? { ...m, content: m.content + event.text }
                  : m,
              ),
            );
        },
      );
      await refresh();
    } catch (e) {
      if (active.current && run === generation.current) setError(String(e));
    } finally {
      if (active.current && run === generation.current) setBusy(false);
    }
  }

  function newChat() {
    setParams({ new: String(Date.now()) });
    setCid(null);
    setMessages([]);
    setError("");
    setInspected(null);
  }

  return (
    <div className="chat-layout">
      <section className="panel chat-panel">
        <div className="panel-heading">
          <div>
            <h1 className="text-lg font-semibold">AI Chat</h1>
            <p className="muted text-xs">
              Ask across {docs.length} indexed documents
            </p>
          </div>
          <button className="secondary" disabled={busy} onClick={newChat}>
            <Plus size={16} /> New chat
          </button>
        </div>
        <div ref={scroll} className="chat-scroll">
          {error && (
            <div className="notice" role="alert">
              {error}
            </div>
          )}
          {loading ? (
            <p className="muted">Loading conversation…</p>
          ) : !messages.length ? (
            <div className="empty-state chat-empty">
              <span className="assistant-logo">
                <Workflow size={27} />
              </span>
              <h2>Knowledge at your fingertips</h2>
              <p>Ask a question and get answers grounded in your documents.</p>
              {!docs.length ? (
                <Link to="/documents" className="primary">
                  <FileText size={16} /> Upload a PDF
                </Link>
              ) : (
                <div className="suggestions">
                  {[
                    "Summarize the key information.",
                    "What are the main conclusions?",
                    "List important dates and figures.",
                  ].map((q) => (
                    <button
                      className="secondary"
                      key={q}
                      onClick={() => setQuestion(q)}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            messages.map((m, i) => (
              <article key={i} className={`message ${m.role}`}>
                <div className="message-heading">
                  <strong>
                    {m.role === "assistant" ? "KnowFlow AI" : "You"}
                  </strong>
                  {m.role === "assistant" && m.content && (
                    <button
                      className="icon-button"
                      aria-label="Copy answer"
                      onClick={() =>
                        void navigator.clipboard
                          .writeText(m.content)
                          .then(() => setCopied(i))
                          .catch(() => setError("Clipboard unavailable"))
                      }
                    >
                      {copied === i ? <Check size={15} /> : <Copy size={15} />}
                    </button>
                  )}
                </div>
                {m.role === "assistant" ? (
                  m.content ? (
                    <Markdown
                      content={m.content}
                      sources={m.sources}
                      onSource={openSource}
                    />
                  ) : (
                    <p className="muted">
                      {busy
                        ? "Retrieving and generating…"
                        : "No answer returned."}
                    </p>
                  )
                ) : (
                  <p className="whitespace-pre-wrap">{m.content}</p>
                )}
                {m.role === "assistant" && !!m.sources?.length && (
                  <button
                    className="text-link mt-3"
                    onClick={() => setInspected(i)}
                  >
                    {m.sources.length} retrieved sources{" "}
                    <span>
                      {m.retrieval_ms != null ? `· ${m.retrieval_ms} ms` : null}
                    </span>
                  </button>
                )}
              </article>
            ))
          )}
        </div>
        <form
          className="composer"
          onSubmit={(e) => {
            e.preventDefault();
            void ask();
          }}
        >
          <textarea
            rows={2}
            aria-label="Question"
            placeholder="Ask about your documents…"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void ask();
              }
            }}
          />
          <button
            className="primary"
            aria-label="Send question"
            disabled={busy || loading || !question.trim()}
          >
            {busy ? (
              <LoaderCircle size={20} className="animate-spin" />
            ) : (
              <ArrowUp size={20} />
            )}
          </button>
        </form>
        <p className="composer-note">
          Answers may be incomplete. Verify important information using the
          source documents.
        </p>
      </section>
      <aside className="panel inspector">
        <div className="panel-heading">
          <h2 className="flex items-center gap-2">
            <SlidersHorizontal size={17} /> Retrieval settings
          </h2>
        </div>
        <div className="settings-panel">
          <label>
            Retrieval strategy
            <select
              className="field w-full"
              disabled={busy}
              value={strategy}
              onChange={(e) => setStrategy(e.target.value as Strategy)}
            >
              <option value="hybrid">Hybrid (RRF)</option>
              <option value="vector">Semantic search</option>
              <option value="keyword">BM25 keyword search</option>
            </select>
          </label>
          <label>
            Top K: <strong>{topK}</strong>
            <input
              className="w-full"
              type="range"
              min="1"
              max="10"
              value={topK}
              disabled={busy}
              onChange={(e) => setTopK(Number(e.target.value))}
            />
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              disabled={busy}
              checked={rerank}
              onChange={(e) => setRerank(e.target.checked)}
            />{" "}
            Cross-encoder reranking
          </label>
        </div>
        <div className="panel-heading">
          <h2>Retrieved sources</h2>
        </div>
        <div className="source-list">
          <p className="muted text-xs">
            {sources.length} chunks
            {inspectedMessage?.retrieval_ms != null
              ? ` · ${inspectedMessage.retrieval_ms} ms`
              : ""}
          </p>
          {sources.map((s) => (
            <article key={s.source} className="source-card">
              <button
                className="text-link source-title"
                onClick={() => openSource(s)}
              >
                [{s.source}] {s.name} · p. {s.page}
              </button>
              <details>
                <summary>Source excerpt</summary>
                <p>{s.content}</p>
              </details>
              <p className="muted text-xs">
                Cosine: {Number(s.similarity).toFixed(3)}
                {s.bm25_score != null && " · BM25 " + s.bm25_score.toFixed(3)}
                {s.rrf_score != null && " · RRF " + s.rrf_score.toFixed(4)}
                {s.rerank_score !== undefined
                  ? ` · Rerank: ${Number(s.rerank_score).toFixed(3)}`
                  : ""}
              </p>
            </article>
          ))}
          {!sources.length && (
            <p className="muted text-sm">
              Sources appear after retrieval. Earlier conversations may not have
              saved source metadata.
            </p>
          )}
        </div>
      </aside>
    </div>
  );
}
