import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";
import type { ReactNode } from "react";
import { get, api } from "./api";
import type { DocumentRecord, Conversation } from "./api";

export type Profile = { id: string; name: string; email: string };

function useWorkspaceState(profile: Profile) {
  const [docs, setDocs] = useState<DocumentRecord[]>([]);
  const [history, setHistory] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [d, h] = await Promise.all([
        get<DocumentRecord[]>("/documents"),
        get<Conversation[]>("/conversations"),
      ]);
      setDocs(d);
      setHistory(h);
    } catch (e) {
      setDocs([]);
      setHistory([]);
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function upload(file: File) {
    setBusy(true);
    setError("");
    try {
      const data = new FormData();
      data.append("file", file);
      await api("/documents", { method: "POST", body: data });
      await refresh();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setBusy(true);
    setError("");
    try {
      await api(`/documents/${id}`, { method: "DELETE" });
      await refresh();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }
  return {
    profile,
    docs,
    history,
    loading,
    busy,
    error,
    refresh,
    upload,
    remove,
  };
}
const Workspace = createContext<ReturnType<typeof useWorkspaceState> | null>(
  null,
);

export function WorkspaceProvider({
  children,
  profile,
}: {
  children: ReactNode;
  profile: Profile;
}) {
  return (
    <Workspace.Provider value={useWorkspaceState(profile)}>
      {children}
    </Workspace.Provider>
  );
}

export function useWorkspace() {
  const value = useContext(Workspace);
  if (!value) throw new Error("Workspace provider required");
  return value;
}
