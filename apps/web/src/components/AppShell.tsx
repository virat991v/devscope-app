"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { api, clearToken, getToken, setToken, ApiError, type ApiUser } from "@/lib/api";

const UserCtx = createContext<ApiUser | null>(null);
export const useAppUser = () => useContext(UserCtx);

const STUDENT_NAV = [
  { href: "/dashboard", label: "Overview" },
  { href: "/analyzer", label: "Analyzer" },
  { href: "/report", label: "Progress Report" },
  { href: "/resume", label: "Resume" },
  { href: "/connections", label: "Connections" },
  { href: "/classes", label: "My Classes" },
  { href: "/setup", label: "Guided Setup" },
];
const TEACHER_NAV = [
  { href: "/dashboard", label: "Overview" },
  { href: "/classes", label: "My Classes" },
  { href: "/teacher/students", label: "Students" },
];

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

  if (!user) return <p className="eyebrow px-6 py-16">{"// Loading…"}</p>;

  const nav = user.role === "teacher" ? TEACHER_NAV : STUDENT_NAV;
  const isActive = (href: string) =>
    href === "/dashboard" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
  const wrongRole = role && user.role !== role;

  return (
    <UserCtx.Provider value={user}>
      <div className="min-h-screen">
        <header className="border-b border-white/10">
          <div className="max-w-[1240px] mx-auto px-6 py-4 flex items-center justify-between gap-4 flex-wrap">
            <Link href="/dashboard" className="font-mono tracking-widest">{"// DEVSCOPE"}</Link>
            <div className="flex items-center gap-3 flex-wrap">
              <span className="bg-electric rounded-full px-3 py-1 text-xs font-mono uppercase tracking-wider">
                {user.role}
              </span>
              <span className="text-sm">
                {user.displayName} <span className="text-muted">· {user.email}</span>
              </span>
              <button onClick={logout} className="border border-white/20 rounded-full px-5 py-2 min-h-[40px]">
                Log out
              </button>
            </div>
          </div>
        </header>

        <div className="max-w-[1240px] mx-auto px-6 py-8 grid gap-8 md:grid-cols-[220px_1fr]">
          <nav aria-label={user.role === "teacher" ? "Teacher" : "Student"} className="md:sticky md:top-8 self-start">
            <p className="eyebrow mb-3">{user.role === "teacher" ? "// Teacher" : "// Student"}</p>
            <ul className="flex md:flex-col gap-2 flex-wrap">
              {nav.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={isActive(item.href) ? "page" : undefined}
                    className={`inline-flex items-center rounded-full md:rounded-card px-4 py-2.5 min-h-[40px] border text-sm transition-colors ${
                      isActive(item.href)
                        ? "bg-electric border-electric text-white"
                        : "border-white/10 bg-charcoal text-muted hover:text-white"
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <main className="min-w-0">
            {error && <p role="alert" className="text-error text-sm mb-6">{error}</p>}
            {wrongRole ? (
              <section className="bg-charcoal border border-white/10 rounded-card p-8">
                <p className="eyebrow">{"// Wrong workspace"}</p>
                <h1 className="text-2xl font-bold mt-3">
                  This page is for {role}s
                </h1>
                <p className="text-muted mt-2">
                  You are signed in as a {user.role} ({user.email}), so this{" "}
                  {role} page is not available to your account. Your own
                  workspace has everything for your role.
                </p>
                <Link href="/dashboard" className="inline-flex items-center bg-electric rounded-full px-6 py-3 min-h-[40px] mt-6">
                  Go to my {user.role} overview →
                </Link>
              </section>
            ) : (
              children
            )}
          </main>
        </div>
      </div>
    </UserCtx.Provider>
  );
}
