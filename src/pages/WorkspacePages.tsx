import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams, useParams } from "react-router-dom";
import {
  FileText,
  MessagesSquare,
  Layers,
  Upload,
  Plus,
  ArrowRight,
  Search,
  Trash2,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
  LoaderCircle,
} from "lucide-react";
import { StatCard } from "../components/common/StatCard";
import { useWorkspace } from "../lib/workspace";
import { api } from "../lib/api";
import type { DocumentRecord } from "../lib/api";

export function ErrorNotice() {
  const { error, refresh } = useWorkspace();
  return error ? (
    <div className="notice" role="alert">
      {error}
      <button className="secondary" onClick={() => void refresh()}>
        Retry
      </button>
    </div>
  ) : null;
}

function Heading({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      <div className="actions">{children}</div>
    </div>
  );
}

function DocumentTable({
  docs,
  allowDelete = false,
}: {
  docs: DocumentRecord[];
  allowDelete?: boolean;
}) {
  const { busy, remove } = useWorkspace();

  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Pages</th>
            <th>Uploaded</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {docs.map((d) => (
            <tr key={d.id}>
              <td>
                <Link className="file-name" to={`/documents/${d.id}`}>
                  <FileText size={20} />
                  <span>{d.name}</span>
                </Link>
              </td>
              <td>{d.pages}</td>
              <td>
                {d.created_at
                  ? new Date(d.created_at).toLocaleDateString()
                  : "—"}
              </td>
              <td>
                <span className="status">Indexed</span>
              </td>
              <td>
                <div className="actions">
                  <Link
                    className="icon-button"
                    aria-label={`Open ${d.name}`}
                    to={`/documents/${d.id}`}
                  >
                    <ExternalLink size={17} />
                  </Link>
                  {allowDelete && (
                    <button
                      className="icon-button danger"
                      disabled={busy}
                      aria-label={`Delete ${d.name}`}
                      onClick={() => {
                        if (
                          window.confirm(
                            `Delete ${d.name} and its indexed chunks?`,
                          )
                        )
                          void remove(d.id);
                      }}
                    >
                      <Trash2 size={17} />
                    </button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!docs.length && (
        <div className="empty-state">
          <FileText size={30} />
          <h3>No documents</h3>
          <p>Upload a text-based PDF to begin.</p>
        </div>
      )}
    </div>
  );
}

export function Dashboard() {
  const { docs, history, loading } = useWorkspace();

  return (
    <div className="page-stack">
      <Heading
        title="Workspace overview"
        description="Manage your knowledge base and explore your documents."
      >
        <Link to="/documents" className="secondary">
          <Upload size={16} /> Upload PDF
        </Link>
        <Link to="/chat?new=1" className="primary">
          <Plus size={16} /> New chat
        </Link>
      </Heading>
      <ErrorNotice />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Indexed documents"
          value={String(docs.length)}
          icon={FileText}
          hint="PDF documents"
          isLoading={loading}
        />
        <StatCard
          label="Conversations"
          value={String(history.length)}
          icon={MessagesSquare}
          hint="Saved conversations"
          isLoading={loading}
        />
        <StatCard
          label="Document pages"
          value={String(docs.reduce((n, d) => n + d.pages, 0))}
          icon={Layers}
          hint="Pages in indexed PDFs"
          isLoading={loading}
        />
      </div>
      <section className="panel">
        <div className="panel-heading">
          <h2>Recent documents</h2>
          <Link to="/documents" className="text-link">
            View all <ArrowRight size={14} />
          </Link>
        </div>
        {loading ? (
          <p className="muted p-5">Loading documents…</p>
        ) : (
          <DocumentTable docs={docs.slice(0, 5)} />
        )}
      </section>
      <section className="panel">
        <div className="panel-heading">
          <h2>Recent conversations</h2>
          <Link to="/conversations" className="text-link">
            View all <ArrowRight size={14} />
          </Link>
        </div>
        {history.slice(0, 5).map((h) => (
          <Link className="list-row" to={"/chat?id=" + h.id} key={h.id}>
            <MessagesSquare size={19} />
            <span>{h.title}</span>
            <ArrowRight size={15} />
          </Link>
        ))}
        {!history.length && !loading && (
          <p className="muted p-5">
            Start a chat to see your conversations here.
          </p>
        )}
      </section>
    </div>
  );
}

export function Documents() {
  const { docs, busy, loading, upload } = useWorkspace();
  const [params, setParams] = useSearchParams();
  const query = params.get("q") || "";

  const picker = useRef<HTMLInputElement>(null);

  return (
    <div className="page-stack">
      <Heading
        title="Documents"
        description="Upload, preview and manage your indexed PDFs."
      >
        <button
          className="primary"
          disabled={busy}
          onClick={() => picker.current?.click()}
        >
          {busy ? (
            <LoaderCircle size={16} className="animate-spin" />
          ) : (
            <Upload size={16} />
          )}{" "}
          {busy ? "Processing…" : "Upload PDF"}
        </button>
        <input
          ref={picker}
          type="file"
          accept="application/pdf,.pdf"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void upload(file);
            e.target.value = "";
          }}
        />
      </Heading>
      <ErrorNotice />
      <div className="panel">
        <div className="panel-heading">
          <div className="search-field">
            <Search size={17} />
            <input
              aria-label="Filter documents"
              value={query}
              placeholder="Search by name…"
              onChange={(e) =>
                setParams(e.target.value ? { q: e.target.value } : {}, {
                  replace: true,
                })
              }
            />
          </div>
          <span className="muted text-sm">{docs.length} documents</span>
        </div>
        {loading ? (
          <p className="p-5 muted">Loading…</p>
        ) : (
          <DocumentTable
            docs={docs.filter((d) =>
              d.name.toLowerCase().includes(query.toLowerCase()),
            )}
            allowDelete
          />
        )}
      </div>
      <p className="muted text-sm">
        Text-based PDFs up to 20 MB. Scanned documents require OCR, which is not
        supported.
      </p>
    </div>
  );
}

export function DocumentPreview() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const page = Math.max(1, Number(params.get("page")) || 1);
  const { docs } = useWorkspace();
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const doc = docs.find((d) => d.id === id);

  useEffect(() => {
    let active = true;
    let objectUrl = "";
    setUrl("");
    setError("");
    if (!id) return;
    void api(`/documents/${id}/file`)
      .then((r) => r.blob())
      .then((blob) => {
        if (active) {
          objectUrl = URL.createObjectURL(blob);
          setUrl(objectUrl);
        }
      })
      .catch((e) => {
        if (active) setError(String(e));
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [id]);

  return (
    <div className="page-stack">
      <Heading
        title={doc?.name || "Document preview"}
        description={`PDF viewer · page ${page}`}
      >
        <Link className="secondary" to="/documents">
          Back to documents
        </Link>
        {url && (
          <a
            className="primary"
            href={`${url}#page=${page}`}
            target="_blank"
            rel="noreferrer"
          >
            <ExternalLink size={16} /> Open PDF
          </a>
        )}
      </Heading>
      {error ? (
        <div className="notice">{error}</div>
      ) : url ? (
        <iframe
          className="pdf-frame"
          src={`${url}#page=${page}`}
          title={doc?.name || "PDF preview"}
        />
      ) : (
        <p className="muted">Loading PDF…</p>
      )}
    </div>
  );
}

export function Conversations() {
  const { history, loading } = useWorkspace();

  return (
    <div className="page-stack">
      <Heading
        title="Conversations"
        description="Return to your previous questions and answers."
      >
        <Link className="primary" to="/chat?new=1">
          <Plus size={16} /> New chat
        </Link>
      </Heading>
      <ErrorNotice />
      <section className="panel">
        {history.map((h) => (
          <Link key={h.id} to={"/chat?id=" + h.id} className="list-row">
            <MessagesSquare size={20} />
            <span>{h.title}</span>
            <ArrowRight size={16} />
          </Link>
        ))}
        {!history.length && (
          <p className="p-5 muted">
            {loading ? "Loading conversations…" : "No conversations yet."}
          </p>
        )}
      </section>
    </div>
  );
}

export function Settings() {
  const { profile, docs, history, refresh, loading } = useWorkspace();

  return (
    <div className="page-stack">
      <Heading
        title="Account settings"
        description="Your signed-in identity and personal workspace."
      />
      <ErrorNotice />
      <section className="panel settings-panel">
        <div className="flex items-center gap-2 text-emerald-700">
          <ShieldCheck size={21} />
          Verified email
        </div>
        <h2 className="text-lg font-semibold">{profile.name}</h2>
        <p className="break-all">{profile.email}</p>
        <p className="muted">
          Access is managed through Neon Auth. Use the profile menu to sign out.
        </p>
      </section>
      <section className="panel settings-panel">
        <h2>Workspace</h2>
        <p>
          {loading
            ? "Checking connection…"
            : docs.length + " documents · " + history.length + " conversations"}
        </p>
        <button
          className="secondary"
          disabled={loading}
          onClick={() => void refresh()}
        >
          <RefreshCw size={16} />
          Refresh workspace
        </button>
      </section>
    </div>
  );
}
