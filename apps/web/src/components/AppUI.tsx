"use client";
import Link from "next/link";
import type { ApiConnection } from "@/lib/api";

/** Giant numbered page header — same system as home / dashboard concept. */
export function PageHeader({ eyebrow, title, sub, index }: { eyebrow: string; title: string; sub?: string; index?: string }) {
  return (
    <div className="mb-8 md:mb-10">
      <p className="font-mono uppercase tracking-[0.16em] text-xs flex items-center gap-3 text-muted">
        {index && <span className="text-electric font-medium">[{index}]</span>}
        {"//"} {eyebrow}
        <span aria-hidden className="h-px flex-1 bg-white/10" />
        <span aria-hidden className="text-electric text-base leading-none">+</span>
      </p>
      <h1 className="text-[clamp(2.4rem,6vw,4.2rem)] font-bold mt-4 leading-[0.98] tracking-tight">{title}</h1>
      {sub && <p className="text-muted mt-4 max-w-2xl text-[15px] leading-relaxed">{sub}</p>}
    </div>
  );
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <section className={`bg-charcoal/80 border border-white/10 rounded-[22px] p-6 md:p-7 shadow-[0_24px_60px_-40px_rgba(0,0,0,0.9)] ${className}`}>{children}</section>
  );
}

export function EmptyState({
  title, body, ctaHref, ctaLabel,
}: { title: string; body: string; ctaHref?: string; ctaLabel?: string }) {
  return (
    <div>
      <p aria-hidden className="font-mono text-electric text-2xl leading-none">−</p>
      <h2 className="font-bold text-xl mt-3">{title}</h2>
      <p className="text-muted text-sm mt-2 max-w-2xl leading-relaxed">{body}</p>
      {ctaHref && ctaLabel && (
        <Link href={ctaHref} className="inline-flex items-center bg-electric rounded-full px-7 py-3.5 min-h-[44px] mt-6 text-sm font-medium hover:brightness-125 transition">
          {ctaLabel} →
        </Link>
      )}
    </div>
  );
}

export function StatusPill({ connection }: { connection?: ApiConnection }) {
  if (!connection)
    return <span className="font-mono text-[11px] uppercase tracking-wider text-muted border border-white/15 rounded-full px-3 py-1 whitespace-nowrap">Not connected</span>;
  const styles: Record<ApiConnection["verification_status"], string> = {
    pending: "text-warning border-warning/40",
    verified: "text-success border-success/40",
    failed: "text-error border-error/40",
    revoked: "text-error border-error/40",
  };
  const labels: Record<ApiConnection["verification_status"], string> = {
    pending: "Pending verification",
    verified: "Verified ✓",
    failed: "Verification failed",
    revoked: "Revoked",
  };
  return (
    <span className={`font-mono text-[11px] uppercase tracking-wider border rounded-full px-3 py-1 whitespace-nowrap ${styles[connection.verification_status]}`}>
      {labels[connection.verification_status]}
    </span>
  );
}

export const inputCls = "bg-ink border border-white/15 rounded-full px-5 py-3 min-h-[44px] flex-1 min-w-0 placeholder:text-muted/70 focus:border-electric outline-none transition-colors";
export const btnCls = "bg-electric rounded-full px-7 min-h-[44px] disabled:opacity-60 inline-flex items-center justify-center font-medium hover:brightness-125 transition";
export const ghostBtnCls = "border border-white/20 rounded-full px-5 min-h-[44px] disabled:opacity-60 inline-flex items-center justify-center text-sm hover:border-white transition-colors";
