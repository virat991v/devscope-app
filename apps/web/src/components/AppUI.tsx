"use client";
import Link from "next/link";
import type { ApiConnection } from "@/lib/api";

/**
 * Compact professional page header: mono eyebrow, 24–28px title,
 * 14px sub. Consistent across every app page.
 */
export function PageHeader({ eyebrow, title, sub, index }: { eyebrow: string; title: string; sub?: string; index?: string }) {
  return (
    <div className="mb-6">
      <p className="font-mono uppercase tracking-[0.16em] text-[11px] text-muted">
        {index && <span className="text-electric font-medium">[{index}] </span>}
        {"//"} {eyebrow}
      </p>
      <h1 className="mt-2 text-2xl md:text-[28px] font-semibold leading-tight tracking-tight">{title}</h1>
      {sub && <p className="text-muted mt-1.5 max-w-2xl text-sm leading-relaxed">{sub}</p>}
    </div>
  );
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-white/10 bg-charcoal/50 p-5 md:p-6 ${className}`}>{children}</section>
  );
}

export function EmptyState({
  title, body, ctaHref, ctaLabel,
}: { title: string; body: string; ctaHref?: string; ctaLabel?: string }) {
  return (
    <div>
      <p aria-hidden className="font-mono text-electric text-lg leading-none">−</p>
      <h2 className="font-semibold text-base mt-2">{title}</h2>
      <p className="text-muted text-sm mt-1.5 max-w-2xl leading-relaxed">{body}</p>
      {ctaHref && ctaLabel && (
        <Link href={ctaHref} className="mt-4 inline-flex h-10 items-center rounded-lg bg-electric px-4 text-sm font-medium transition hover:brightness-125">
          {ctaLabel} →
        </Link>
      )}
    </div>
  );
}

export function StatusPill({ connection }: { connection?: ApiConnection }) {
  if (!connection)
    return <span className="font-mono text-[10px] uppercase tracking-wider text-muted border border-white/15 rounded-full px-2.5 py-1 whitespace-nowrap">Not connected</span>;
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
    <span className={`font-mono text-[10px] uppercase tracking-wider border rounded-full px-2.5 py-1 whitespace-nowrap ${styles[connection.verification_status]}`}>
      {labels[connection.verification_status]}
    </span>
  );
}

export const inputCls = "h-10 min-w-0 flex-1 rounded-lg border border-white/15 bg-ink px-3.5 text-sm placeholder:text-muted/70 outline-none transition-colors focus:border-electric";
export const btnCls = "inline-flex h-10 items-center justify-center rounded-lg bg-electric px-4 text-sm font-medium transition hover:brightness-125 disabled:opacity-60";
export const ghostBtnCls = "inline-flex h-10 items-center justify-center rounded-lg border border-white/20 px-4 text-sm transition-colors hover:border-white/50 disabled:opacity-60";
