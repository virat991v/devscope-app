"use client";
import Link from "next/link";
import type { ApiConnection } from "@/lib/api";

export function PageHeader({ eyebrow, title, sub }: { eyebrow: string; title: string; sub?: string }) {
  return (
    <div>
      <p className="eyebrow">{`// ${eyebrow}`}</p>
      <h1 className="text-3xl font-bold mt-3">{title}</h1>
      {sub && <p className="text-muted mt-2 max-w-2xl">{sub}</p>}
    </div>
  );
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <section className={`bg-charcoal border border-white/10 rounded-card p-6 ${className}`}>{children}</section>
  );
}

export function EmptyState({
  title, body, ctaHref, ctaLabel,
}: { title: string; body: string; ctaHref?: string; ctaLabel?: string }) {
  return (
    <div>
      <h2 className="font-bold text-lg">{title}</h2>
      <p className="text-muted text-sm mt-2 max-w-2xl">{body}</p>
      {ctaHref && ctaLabel && (
        <Link href={ctaHref} className="inline-flex items-center bg-electric rounded-full px-6 py-3 min-h-[40px] mt-5 text-sm">
          {ctaLabel} →
        </Link>
      )}
    </div>
  );
}

export function StatusPill({ connection }: { connection?: ApiConnection }) {
  if (!connection)
    return <span className="font-mono text-xs uppercase tracking-wider text-muted border border-white/15 rounded-full px-3 py-1">Not connected</span>;
  const styles: Record<ApiConnection["verification_status"], string> = {
    pending: "text-warning border-warning/40",
    verified: "text-success border-success/40",
    failed: "text-error border-error/40",
    revoked: "text-error border-error/40",
  };
  const labels: Record<ApiConnection["verification_status"], string> = {
    pending: "Pending verification",
    verified: "Verified",
    failed: "Verification failed",
    revoked: "Revoked",
  };
  return (
    <span className={`font-mono text-xs uppercase tracking-wider border rounded-full px-3 py-1 ${styles[connection.verification_status]}`}>
      {labels[connection.verification_status]}
    </span>
  );
}

export const inputCls = "bg-ink border border-white/15 rounded-control px-4 py-3 min-h-[40px] flex-1 min-w-0";
export const btnCls = "bg-electric rounded-full px-6 min-h-[40px] disabled:opacity-60 inline-flex items-center justify-center";
export const ghostBtnCls = "border border-white/20 rounded-full px-5 min-h-[40px] disabled:opacity-60 inline-flex items-center justify-center text-sm";
