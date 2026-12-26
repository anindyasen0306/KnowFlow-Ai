import { ThemeToggle } from "../common/ThemeToggle";
import { useState, useRef, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Menu, Settings, Search, LogOut, ChevronDown } from "lucide-react";
import { authClient } from "../../lib/neon";
import { initialsFromName } from "../../lib/utils";
import { useWorkspace } from "../../lib/workspace";

export function Topbar({
  title,
  onOpenMobileNav,
}: {
  title: string;
  onOpenMobileNav: () => void;
}) {
  const { profile } = useWorkspace();
  const [query, setQuery] = useState(""),
    [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const navigate = useNavigate();

  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function close(e: PointerEvent) {
      if (e.target instanceof Node && !box.current?.contains(e.target))
        setOpen(false);
    }
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);

  async function logout() {
    setBusy(true);
    setError("");
    try {
      const result = await authClient.signOut();
      if (result.error) throw Error();
      window.location.replace("/auth");
    } catch {
      setBusy(false);
      setError("Could not sign out. Please retry.");
    }
  }

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-slate-200 bg-white px-4 sm:px-6">
      <button
        className="icon-button lg:hidden"
        onClick={onOpenMobileNav}
        aria-label="Open navigation"
      >
        <Menu size={20} />
      </button>
      <h2 className="min-w-0 truncate font-semibold text-sm">{title}</h2>
      <form
        className="ml-auto hidden items-center gap-2 sm:flex"
        onSubmit={(e) => {
          e.preventDefault();
          navigate("/documents?q=" + encodeURIComponent(query));
        }}
      >
        <Search size={16} />
        <input
          aria-label="Search documents"
          className="field w-56"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search documents…"
        />
      </form>
      <div className="ml-auto flex shrink-0 sm:ml-0">
        <ThemeToggle />
      </div>
      <Link
        to="/settings"
        aria-label="Workspace settings"
        className="icon-button"
      >
        <Settings size={19} />
      </Link>
      <div
        ref={box}
        className="relative"
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
        }}
      >
        <button
          onClick={() => setOpen(!open)}
          className="flex items-center gap-2"
          aria-label="Profile"
          aria-expanded={open}
        >
          <span className="grid size-9 place-items-center rounded-full bg-[#008563] text-sm text-white">
            {initialsFromName(profile.name)}
          </span>
          <ChevronDown size={15} />
        </button>
        {open && (
          <div className="absolute right-0 mt-3 w-64 rounded-xl border border-slate-200 bg-white p-4 shadow-lg space-y-3 text-sm">
            <strong>{profile.name}</strong>
            <p className="break-all text-slate-600">{profile.email}</p>
            <p className="text-emerald-700">Verified account</p>
            <Link
              className="flex gap-2"
              to="/settings"
              onClick={() => setOpen(false)}
            >
              <Settings size={17} />
              Account settings
            </Link>
            {error && <p role="alert">{error}</p>}
            <button
              className="flex gap-2 text-red-600"
              disabled={busy}
              onClick={() => void logout()}
            >
              <LogOut size={17} />
              {busy ? "Signing out…" : "Logout"}
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
