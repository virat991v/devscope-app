"use client";
import AppShell, { useAppUser } from "@/components/AppShell";
import { PageHeader, Card, EmptyState } from "@/components/AppUI";

function ResumeInner() {
  const user = useAppUser()!;
  return (
    <div className="space-y-6">
      <PageHeader index="04" eyebrow="AI resume" title="A resume that updates itself"
        sub="Generated only from supported evidence — factual projects, skills and certificates. No invented facts, ever." />

      {/* Paper-like preview sheet with the real account identity only. */}
      <section className="bg-cream text-[#14161A] rounded-[26px] p-8 md:p-12 shadow-[0_30px_80px_-40px_rgba(242,237,227,0.35)]">
        <p className="font-mono text-xs uppercase tracking-widest text-[#14161A]/60">{"// Resume preview"}</p>
        <h2 className="text-4xl font-bold mt-4">{user.displayName}</h2>
        <p className="text-[#14161A]/70 mt-1">{user.email}</p>
        <div className="border-t border-[#14161A]/15 mt-8 pt-6 space-y-6 text-sm">
          {["Projects", "Skills", "Coding profiles", "Certificates"].map((section) => (
            <div key={section}>
              <h3 className="font-mono text-xs uppercase tracking-widest">{section}</h3>
              <p className="text-[#14161A]/60 mt-1">
                Nothing here yet — this section fills from verified evidence only.
              </p>
            </div>
          ))}
        </div>
      </section>

      <Card>
        <EmptyState
          title="Download not available yet"
          body="Your downloadable PDF resume is generated after the Analyzer verifies your evidence (Phase 4) and auto-updates after every successful sync. Connect your sources first so there is real evidence to write from."
          ctaHref="/connections" ctaLabel="Connect sources" />
        <button disabled className="border border-white/20 rounded-full px-6 py-3 min-h-[40px] mt-5 text-sm opacity-50 cursor-not-allowed"
          title="Available after your first Analyzer run">
          Download PDF — after first analysis
        </button>
      </Card>
    </div>
  );
}

export default function ResumePage() {
  return (
    <AppShell role="student">
      <ResumeInner />
    </AppShell>
  );
}
