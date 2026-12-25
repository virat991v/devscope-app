"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const APP_PREFIXES = ["/dashboard", "/analyzer", "/report", "/resume", "/connections", "/setup", "/classes", "/teacher"];

/** Public pages (landing, login, invite) get the marketing header/footer.
 *  Logged-in app pages render their own AppShell instead — no double chrome. */
export default function PublicChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "/";
  const isApp = APP_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  if (isApp) return <>{children}</>;
  return (
    <>
      <header className="flex items-center justify-between px-6 py-5 max-w-[1240px] mx-auto">
        <Link href="/" className="font-mono tracking-widest">{"// DEVSCOPE"}</Link>
        <nav className="flex gap-3 items-center">
          <Link href="/login" className="text-muted hover:text-white">Log in</Link>
          <Link href="/login" className="bg-white text-electric rounded-full px-5 py-2 min-h-[40px] inline-flex items-center">Get started</Link>
        </nav>
      </header>
      <main>{children}</main>
      <footer className="overflow-hidden mt-24">
        <div aria-hidden className="text-electric font-bold leading-none text-[18vw] whitespace-nowrap translate-y-[30%] select-none">DEVSCOPE</div>
      </footer>
    </>
  );
}
