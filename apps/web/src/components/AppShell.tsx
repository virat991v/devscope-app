"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { api, clearToken, getToken, setToken, ApiError, type ApiUser } from "@/lib/api";

const UserCtx = createContext<ApiUser | null>(null);
export const useAppUser = () => useContext(UserCtx);

/* ── Small inline SVG icons (18px, stroke) ─────────────────────────────── */
type IconName = "grid" | "chart" | "report" | "doc" | "link" | "users" | "compass" | "logout";
const PATHS: Record<IconName, React.ReactNode> = {
  grid: (<><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>),
  chart: (<><path d="M4 20V10" /><path d="M10 20V4" /><path d="M16 20v-7" /><path d="M22 20H2" /></>),
  report: (<><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" /></>),
  doc: (<><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /><path d="M9 13h6M9 17h6" /></>),
  link: (<><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></>),
  users: (<><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></>),
  compass: (<><circle cx="12" cy="12" r="10" /><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" /></>),
  logout: (<><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="M16 17l5-5-5-5" /><path d="M21 12H9" /></>),
};
function Icon({ name, className = "h-[18px] w-[18px]" }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`${className} shrink-0`}>
      {PATHS[name]}
    </svg>
  );
}

const STUDENT_NAV: { href: string; label: string; short: string; icon: IconName }[] = [
  { href: "/dashboard", label: "Overview", short: "Home", icon: "grid" },
  { href: "/analyzer", label: "Analyzer", short: "Analyze", icon: "chart" },
  { href: "/report", label: "Progress Report", short: "Report", icon: "report" },
  { href: "/resume", label: "Resume", short: "Resume", icon: "doc" },
  { href: "/connections", label: "Connections", short: "Connect", icon: "link" },
  { href: "/classes", label: "My Classes", short: "Classes", icon: "users" },
  { href: "/setup", label: "Guided Setup", short: "Setup", icon: "compass" },
];
const TEACHER_NAV: typeof STUDENT_NAV = [
  { href: "/dashboard", label: "Overview", short: "Home", icon: "grid" },
  { href: "/classes", label: "My Classes", short: "Classes", icon: "report" },
  { href: "/teacher/students", label: "Students", short: "Students", icon: "users" },
];

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("") || "D";
}

/**
 * Professional app shell: compact sidebar (240px ≥1280, 64px icon rail
 * 768–1279, bottom nav <768) + top bar + max-width content grid.
 * Auth guard (no token / 401 -> /login) and role guard (wrong role ->
 * blocked panel, never the other role's data). Consumes the OAuth
 * callback fragment (#token=...&invite=...).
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

  if (!user) {
    return (
      <div className="min-h-screen">
        <p className="eyebrow px-6 py-16">{"// Loading your workspace…"}</p>
      </div>
    );
  }

  const nav = user.role === "teacher" ? TEACHER_NAV : STUDENT_NAV;
  const isActive = (href: string) =>
    href === "/dashboard" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
  const wrongRole = role && user.role !== role;
  const current = nav.find((n) => isActive(n.href));
  const crumb = current?.label ?? (pathname.startsWith("/teacher/students/") ? "Student profile"
    : pathname.startsWith("/classes/") ? "Class" : "Workspace");

  return (
    <UserCtx.Provider value={user}>
      <div className="ds-app min-h-screen">
        {/* ── Sidebar: 64px icon rail (md) → 240px full (xl) ─────────── */}
        <aside className="fixed inset-y-0 left-0 z-40 hidden md:flex md:w-16 xl:w-60 flex-col border-r border-white/10 bg-[#0D0D0D]">
          <div className="flex h-14 items-center gap-2.5 border-b border-white/10 px-3 xl:px-4">
            <Link href="/dashboard" aria-label="DEVSCOPE overview"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-electric font-mono text-[13px] font-bold text-white">
              D+
            </Link>
            <Link href="/dashboard" className="hidden xl:block min-w-0">
              <span className="block font-mono text-[13px] font-medium tracking-[0.18em] leading-tight">DEVSCOPE</span>
              <span className="block text-[11px] capitalize text-muted leading-tight">{user.role} workspace</span>
            </Link>
          </div>

          <nav aria-label={user.role === "teacher" ? "Teacher" : "Student"} className="flex-1 overflow-y-auto px-2 xl:px-3 py-3">
            <p className="hidden xl:block px-2 pb-2 font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
              {user.role === "teacher" ? "// Teacher" : "// Student"}
            </p>
            <ul className="space-y-0.5">
              {nav.map((item, i) => {
                const active = isActive(item.href);
                return (
                  <li key={item.href}>
                    <Link href={item.href} aria-current={active ? "page" : undefined} title={item.label}
                      className={`group relative flex h-10 items-center justify-center xl:justify-start gap-3 rounded-lg px-2 xl:px-3 text-sm transition-colors ${
                        active
                          ? "bg-electric/20 font-medium text-white"
                          : "text-muted hover:bg-white/5 hover:text-white"}`}>
                      {active && <span aria-hidden className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r bg-electric" />}
                      <Icon name={item.icon} className={`h-[18px] w-[18px] ${active ? "text-white" : ""}`} />
                      <span className="hidden xl:block flex-1 truncate">{item.label}</span>
                      <span aria-hidden className={`hidden xl:block font-mono text-[10px] ${active ? "text-white/60" : "text-muted/60"}`}>
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      {/* tooltip on icon rail */}
                      <span aria-hidden className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 hidden -translate-y-1/2 whitespace-nowrap rounded-md border border-white/10 bg-charcoal px-2.5 py-1.5 text-xs text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100 md:block xl:hidden">
                        {item.label}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="border-t border-white/10 p-2 xl:p-3">
            <div className="flex items-center justify-center xl:justify-start gap-3 rounded-lg px-1 xl:px-2 py-1.5">
              <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-electric/25 text-xs font-bold text-white">
                {initials(user.displayName)}
              </span>
              <span className="hidden xl:block min-w-0 flex-1">
                <span className="block truncate text-sm font-medium leading-tight">{user.displayName}</span>
                <span className="block truncate text-xs text-muted leading-tight">{user.email}</span>
              </span>
              <button onClick={logout} title="Log out" aria-label="Log out"
                className="hidden xl:flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-white/5 hover:text-white">
                <Icon name="logout" className="h-4 w-4" />
              </button>
            </div>
            <button onClick={logout} title="Log out" aria-label="Log out"
              className="mt-1 flex h-10 w-full items-center justify-center rounded-lg text-muted transition-colors hover:bg-white/5 hover:text-white xl:hidden">
              <Icon name="logout" />
            </button>
          </div>
        </aside>

        {/* ── Main column ─────────────────────────────────────────────── */}
        <div className="md:pl-16 xl:pl-60">
          <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-white/10 bg-ink/90 px-4 backdrop-blur sm:px-6">
            <Link href="/dashboard" className="flex items-center gap-2 md:hidden">
              <span aria-hidden className="flex h-8 w-8 items-center justify-center rounded-lg bg-electric font-mono text-[13px] font-bold">D+</span>
              <span className="font-mono text-[13px] font-medium tracking-[0.18em]">DEVSCOPE</span>
            </Link>
            <nav aria-label="Breadcrumb" className="hidden md:flex items-center gap-2 text-sm min-w-0">
              <span className="capitalize text-muted">{user.role}</span>
              <span aria-hidden className="text-muted/60">/</span>
              <span className="truncate font-medium">{crumb}</span>
            </nav>
            <div className="ml-auto flex items-center gap-3">
              <span className="rounded-full border border-electric/50 bg-electric/15 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-white">
                {user.role}
              </span>
              <span aria-hidden className="flex h-8 w-8 items-center justify-center rounded-full bg-electric/25 text-xs font-bold">
                {initials(user.displayName)}
              </span>
              <button onClick={logout}
                className="flex h-9 items-center gap-2 rounded-lg border border-white/15 px-3 text-sm text-muted transition-colors hover:border-white/40 hover:text-white">
                <Icon name="logout" className="h-4 w-4" />
                <span className="hidden sm:inline">Log out</span>
              </button>
            </div>
          </header>

          <main key={pathname} className="ds-page-enter mx-auto w-full max-w-[1200px] px-4 py-6 pb-24 sm:px-6 md:pb-10">
            {error && <p role="alert" className="text-error text-sm mb-6">{error}</p>}
            {wrongRole ? (
              <section className="rounded-2xl border border-white/10 bg-charcoal/50 p-6 md:p-8">
                <p className="eyebrow">{"// Wrong workspace"}</p>
                <h1 className="mt-3 text-2xl font-semibold tracking-tight">This page is for {role}s.</h1>
                <p className="text-muted mt-2 max-w-xl text-sm leading-relaxed">
                  You are signed in as a {user.role} ({user.email}), so this {role} page is not
                  available to your account. Your own workspace has everything for your role.
                </p>
                <Link href="/dashboard"
                  className="mt-6 inline-flex h-10 items-center rounded-lg bg-electric px-4 text-sm font-medium transition hover:brightness-125">
                  Go to my {user.role} overview →
                </Link>
              </section>
            ) : (
              children
            )}
          </main>
        </div>

        {/* ── Bottom nav (<768) ───────────────────────────────────────── */}
        <nav aria-label={user.role === "teacher" ? "Teacher" : "Student"}
          className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#0D0D0D]/95 backdrop-blur md:hidden">
          <ul className="flex items-stretch px-1 py-1.5">
            {nav.map((item) => {
              const active = isActive(item.href);
              return (
                <li key={item.href} className="flex-1 min-w-0">
                  <Link href={item.href} aria-current={active ? "page" : undefined}
                    className={`flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-lg px-1 py-1.5 transition-colors ${
                      active ? "bg-electric/20 text-white" : "text-muted"}`}>
                    <Icon name={item.icon} className="h-5 w-5" />
                    <span className={`max-w-full truncate text-[10px] leading-none ${active ? "font-semibold" : ""}`}>{item.short}</span>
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
