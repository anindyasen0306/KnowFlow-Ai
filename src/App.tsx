import { lazy, Suspense, useEffect, useState } from "react";
import type { Profile } from "./lib/workspace";
import { authClient } from "./lib/neon";

import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

import { AppLayout } from "./components/layout/AppLayout";
import { WorkspaceProvider } from "./lib/workspace";

import {
  Dashboard,
  Documents,
  DocumentPreview,
  Conversations,
  Settings,
} from "./pages/WorkspacePages";

const Chat = lazy(async () => ({
  default: (await import("./pages/Chat")).Chat,
}));
import { Auth } from "./pages/Auth";

function ProtectedLayout() {
  const [user, setUser] = useState<Profile | null | undefined>();

  useEffect(() => {
    let active = true,
      seq = 0;
    async function check() {
      const id = ++seq;
      try {
        const { data, error } = await authClient.getSession();
        if (active && id === seq)
          setUser(!error && data?.user?.emailVerified ? data.user : null);
      } catch {
        if (active && id === seq) setUser(null);
      }
    }
    void check();
    window.addEventListener("focus", check);
    window.addEventListener("knowflow:expired", check);
    const timer = setInterval(check, 60000);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("focus", check);
      window.removeEventListener("knowflow:expired", check);
    };
  }, []);
  if (user === undefined)
    return (
      <main className="grid min-h-screen place-items-center">
        Checking your session…
      </main>
    );
  if (!user) return <Navigate to="/auth" replace />;

  return (
    <WorkspaceProvider key={user.id} profile={user}>
      <AppLayout />
    </WorkspaceProvider>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/auth" element={<Auth />} />

        <Route element={<ProtectedLayout />}>
          <Route index element={<Navigate to="/dashboard" replace />} />

          <Route path="dashboard" element={<Dashboard />} />

          <Route path="documents" element={<Documents />} />

          <Route path="documents/:id" element={<DocumentPreview />} />

          <Route
            path="chat"
            element={
              <Suspense fallback={<p>Opening chat…</p>}>
                <Chat />
              </Suspense>
            }
          />

          <Route path="conversations" element={<Conversations />} />

          <Route path="settings" element={<Settings />} />

          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
