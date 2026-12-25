import Link from "next/link";

const steps = ["Connect GitHub", "Scanning commits", "Analyzing evidence", "Score ready"];
const sources = ["GitHub", "LeetCode", "HackerRank", "LinkedIn", "Certificates"];

export default function LandingPage() {
  return (
    <div className="max-w-[1240px] mx-auto px-6">
      <section className="bg-electric rounded-[24px] px-8 py-16 md:px-16">
        <p className="eyebrow text-white/70">{"// Developer analytics for colleges"}</p>
        <h1 className="text-5xl md:text-7xl font-bold leading-[1.02] mt-6">
          Scattered profiles.<br />One <span className="font-serif italic font-normal">verified</span> score.
        </h1>
        <p className="text-white/80 max-w-xl mt-6">
          Students connect GitHub, LeetCode, HackerRank, LinkedIn and certificates.
          DEVSCOPE turns them into evidence-backed insights, a progress report and an
          auto-updated resume. Teachers see only their own class.
        </p>
        <div className="flex gap-3 mt-8 flex-wrap">
          <Link href="/login" className="bg-white text-electric rounded-full px-6 py-3 min-h-[40px]">Analyze my profile →</Link>
          <Link href="/login" className="border border-white/40 rounded-full px-6 py-3 min-h-[40px]">For teachers</Link>
        </div>
        {/* Live-feeling demo panel (anysite system); static in Phase 1,
            animated sequence lands with real sync in Phase 3. */}
        <div className="bg-ink rounded-card border border-white/10 mt-12 p-6 font-mono text-sm">
          <div className="flex gap-2 flex-wrap mb-4">
            {steps.map((s, i) => (
              <span key={s} className={`rounded-full px-3 py-1 border ${i === steps.length - 1 ? "bg-electric border-electric" : "border-white/20 text-muted"}`}>
                {String(i + 1).padStart(2, "0")} {s}
              </span>
            ))}
          </div>
          <p className="text-muted">$ devscope analyze --student sample</p>
          <p className="text-success">✓ evidence captured · missing data labelled, never zero</p>
          <p>DEVSCOPE <span className="text-2xl font-bold">782</span> / 1000 <span className="text-muted">(sample data)</span></p>
        </div>
      </section>

      <section className="py-16">
        <p className="eyebrow">{"// Sources"}</p>
        <div className="flex gap-8 flex-wrap mt-6 text-muted text-xl">
          {sources.map((s) => <span key={s} className="hover:text-white transition-colors">{s}</span>)}
        </div>
      </section>

      <section className="pb-8 grid md:grid-cols-3 gap-4">
        {[
          ["Prove your skills", "Every claim traces to source evidence with a date."],
          ["Find weak topics", "DSA, languages and consistency gaps, made visible."],
          ["Resume that updates itself", "Generated only from supported evidence. No invented facts."],
        ].map(([title, body], i) => (
          <article key={title} className="bg-charcoal rounded-card border border-white/10 p-6">
            <p className="eyebrow">{String(i + 1).padStart(2, "0")} / Outcome</p>
            <h2 className="text-2xl font-bold mt-3">{title}</h2>
            <p className="text-muted mt-2">{body}</p>
          </article>
        ))}
      </section>
    </div>
  );
}
