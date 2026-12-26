"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { api, clearToken, getToken, setToken, ApiError, type ApiUser } from "@/lib/api";
import FieldCanvas, { useReducedMotion } from "@/components/FieldCanvas";

const UserCtx = createContext<ApiUser | null>(null);
export const useAppUser = () => useContext(UserCtx);

const STUDENT_NAV = [
  { href: "/dashboard", label: "Overview", short: "Home", desc: "Score + next move" },
  { href: "/analyzer", label: "Analyzer", short: "Analyze", desc: "Evidence by source" },
  { href: "/report", label: "Progress Report", short: "Report", desc: "Growth over time" },
  { href: "/resume", label: "Resume", short: "Resume", desc: "Auto-updated proof" },
  { href: "/connections", label: "Connections", short: "Connect", desc: "GitHub · LC · HR · LI" },
  { href: "/classes", label: "My Classes", short: "Classes", desc: "Your classrooms" },
  { href: "/setup", label: "Guided Setup", short: "Setup", desc: "Finish your profile" },
];
const TEACHER_NAV = [
  { href: "/dashboard", label: "Overview", short: "Home", desc: "Class at a glance" },
  { href: "/classes", label: "My Classes", short: "Classes", desc: "Invite-only rooms" },
  { href: "/teacher/students", label: "Students", short: "Students", desc: "Only your members" },
];

function useScrollProgress() {
  const [pct, setPct] = useState(0);
  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        setPct(max > 0 ? Math.min(1, window.scrollY / max) : 0);
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); cancelAnimationFrame(raf); };
  }, []);
  return pct;
}


/**
 * App shell for every logged-in page: top nav + role-specific sidebar.
 * Auth guard (no token / 401 -> /login) and role guard (wrong role ->
 * blocked panel with a way back, never the other role's data).
 * Also consumes the OAuth callback fragment (#token=...&invite=...).
 */
export default function AppShell({
  role,
  children,
}: {
  role?: "student" | "teacher";
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<ApiUser | null>(null);
  const [error, setError] = useState<string | null>(null);
  const progress = useScrollProgress();
  const reduced = useReducedMotion();

  const load = useCallback(async () => {
    const me = await api<{ user: ApiUser }>("/auth/me");
    setUser(me.user);
  }, []);

  useEffect(() => {
    // OAuth callback lands on /dashboard with #token=... (&invite=...).
    if (window.location.hash.includes("token=")) {
      const params = new URLSearchParams(window.location.hash.slice(1));
      const token = params.get("token");
      const invite = params.get("invite");
      if (token) setToken(token);
      history.replaceState(null, "", window.location.pathname);
      if (token && invite) {
        api("/join", { method: "POST", body: JSON.stringify({ token: invite }) })
          .catch((e) => setError(e instanceof ApiError ? e.message : "Could not join class."))
          .finally(() => load().catch(() => router.push("/login")));
        return;
      }
    }
    if (!getToken()) { router.push("/login"); return; }
    load().catch(() => { clearToken(); router.push("/login"); });
  }, [load, router]);

  async function logout() {
    await api("/auth/logout", { method: "POST" }).catch(() => {});
    clearToken();
    router.push("/login");
  }

  if (!user) return (<div className="relative min-h-screen overflow-hidden"><FieldCanvas /><p className="eyebrow relative px-6 py-16">{"// Loading your workspace…"}</p></div>);

  const nav = user.role === "teacher" ? TEACHER_NAV : STUDENT_NAV;
  const isActive = (href: string) =>
    href === "/dashboard" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
  const wrongRole = role && user.role !== role;

  return (
    <UserCtx.Provider value={user}>
      <div className="ds-app min-h-screen lg:grid lg:grid-cols-[300px_1fr]">
        {/* ── Left living rail (desktop) ─────────────────────────────── */}
        <aside className="relative hidden lg:flex lg:flex-col lg:sticky lg:top-0 lg:h-screen overflow-hidden border-r border-white/10">
          <FieldCanvas />
          <div aria-hidden className="absolute inset-0 bg-ink/55 pointer-events-none" />
          <div className="relative flex flex-col h-full px-7 py-7">
            <Link href="/dashboard" className="font-mono tracking-[0.22em] text-sm">{"// DEVSCOPE"}</Link>
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted mt-2">
              {user.role} workspace <span className="text-electric">+</span>
            </p>

            <nav aria-label={user.role === "teacher" ? "Teacher" : "Student"} className="relative mt-10 flex-1">
              {/* scroll-progress line */}
              <span aria-hidden className="absolute left-[3px] top-1 bottom-1 w-px bg-white/15" />
              <span aria-hidden className="absolute left-[3px] top-1 w-px bg-electric transition-[height] duration-150"
                style={{ height: `calc(${(progress * 100).toFixed(1)}% - 4px)` }} />
              <ul className="space-y-1.5 pl-6">
                {nav.map((item, i) => {
                  const active = isActive(item.href);
                  return (
                    <li key={item.href}>
                      <Link href={item.href} aria-current={active ? "page" : undefined}
                        className={`group block rounded-2xl border transition-all duration-300 ${
                          active
                            ? "bg-electric border-electric px-5 py-4 shadow-[0_18px_50px_-18px_rgba(0,23,255,0.9)]"
                            : "border-transparent px-4 py-2.5 hover:border-white/15 hover:bg-white/5"
                        }`}>
                        <span className={`font-mono text-[11px] tracking-[0.18em] ${active ? "text-white/75" : "text-electric"}`}>
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        <span className={`block font-bold leading-tight transition-all duration-300 ${
                          active ? "text-[26px] text-white mt-0.5" : "text-[15px] text-muted group-hover:text-white"}`}>
                          {item.label}
                        </span>
                        {active && <span className="block text-[13px] text-white/80 mt-1">{item.desc}</span>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>

            <div className="relative border-t border-white/10 pt-5">
              <span className="bg-electric rounded-full px-3 py-1 text-[11px] font-mono uppercase tracking-wider">{user.role}</span>
              <p className="text-sm font-medium mt-3 break-words">{user.displayName}</p>
              <p className="text-muted text-xs break-all">{user.email}</p>
              <button onClick={logout} className="mt-4 border border-white/25 rounded-full px-5 py-2 min-h-[40px] text-sm hover:border-white transition-colors">
                Log out
              </button>
              <p aria-hidden className="font-mono text-[10px] text-muted mt-5 tracking-[0.18em]">
                ALT {String(Math.round(progress * 1000)).padStart(4, "0")}M · {Math.round(progress * 100)}%
              </p>
            </div>
          </div>
        </aside>

        {/* ── Mobile top bar ─────────────────────────────────────────── */}
        <header className="lg:hidden sticky top-0 z-40 bg-ink/90 backdrop-blur border-b border-white/10">
          <div className="px-5 py-3.5 flex items-center justify-between gap-3">
            <Link href="/dashboard" className="font-mono tracking-[0.2em] text-sm">{"// DEVSCOPE"}</Link>
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="bg-electric rounded-full px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider shrink-0">{user.role}</span>
              <span className="text-sm truncate">{user.displayName}</span>
              <button onClick={logout} className="border border-white/25 rounded-full px-3.5 py-1.5 min-h-[36px] text-xs shrink-0">Log out</button>
            </div>
          </div>
          <span aria-hidden className="block h-[2px] bg-white/10">
            <span className="block h-full bg-electric transition-[width] duration-150" style={{ width: `${progress * 100}%` }} />
          </span>
        </header>

        {/* ── Page content (separate route per page) ─────────────────── */}
        <main key={pathname} className={`min-w-0 px-5 sm:px-8 xl:px-12 py-8 lg:py-12 pb-32 lg:pb-16 ${reduced ? "" : "ds-page-enter"}`}>
          <div className="max-w-[1060px] mx-auto">
            {error && <p role="alert" className="text-error text-sm mb-6">{error}</p>}
            {wrongRole ? (
              <section className="relative overflow-hidden bg-charcoal border border-white/10 rounded-[24px] p-8 md:p-12">
                <p className="eyebrow">{"// Wrong workspace"}</p>
                <h1 className="text-4xl md:text-5xl font-bold mt-4 leading-[1.02]">This page is for {role}s.</h1>
                <p className="text-muted mt-4 max-w-xl">
                  You are signed in as a {user.role} ({user.email}), so this {role} page is not
                  available to your account. Your own workspace has everything for your role.
                </p>
                <Link href="/dashboard" className="inline-flex items-center bg-electric rounded-full px-7 py-3.5 min-h-[44px] mt-8 font-medium">
                  Go to my {user.role} overview →
                </Link>
              </section>
            ) : (
              children
            )}
          </div>
        </main>

        {/* ── Mobile bottom bar (labelled, active expands) ───────────── */}
        <nav aria-label={user.role === "teacher" ? "Teacher" : "Student"}
          className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-ink/92 backdrop-blur border-t border-white/10">
          <ul className="flex items-stretch px-2 py-2 gap-1 overflow-x-auto">
            {nav.map((item, i) => {
              const active = isActive(item.href);
              return (
                <li key={item.href} className={active ? "flex-[1.6]" : "flex-1"}>
                  <Link href={item.href} aria-current={active ? "page" : undefined}
                    className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl px-2 py-2 min-h-[52px] transition-all duration-300 ${
                      active ? "bg-electric text-white" : "text-muted"}`}>
                    <span className={`font-mono text-[10px] tracking-widest ${active ? "text-white/75" : "text-electric"}`}>
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className={`text-[11px] leading-none whitespace-nowrap ${active ? "font-bold text-[13px]" : ""}`}>{item.short}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </UserCtx.Provider>
  );
}
