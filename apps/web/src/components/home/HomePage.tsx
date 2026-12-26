"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

/* DEVSCOPE home — redesign concept implemented (home page only).
   Two-colour discipline: ink / cream alternating, electric blue accent.
   Motion: CSS + IntersectionObserver, reduced-motion respected. */

const WORDS = ["verified.", "understood.", "scored.", "believed."];
const SOURCES = ["GitHub", "LeetCode", "HackerRank", "LinkedIn", "Certificates"];

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const fn = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener("change", fn);
    return () => mq.removeEventListener("change", fn);
  }, []);
  return reduced;
}

function useReveal() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const els = root.querySelectorAll(".ds-reveal");
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } }),
      { threshold: 0.12 }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  return ref;
}

function useCountUp(target: number, active: boolean, reduced: boolean) {
  const [value, setValue] = useState(reduced ? target : 0);
  useEffect(() => {
    if (!active) return;
    if (reduced) { setValue(target); return; }
    let raf = 0; const start = performance.now(); const from = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / 1400);
      setValue(Math.round(from + (target - from) * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, active, reduced]);
  return value;
}

function Eyebrow({ children, dark = false }: { children: React.ReactNode; dark?: boolean }) {
  return <p className={`font-mono uppercase tracking-[0.14em] text-xs ${dark ? "text-ink/60" : "text-muted"}`}>{"// "}{children}</p>;
}

function Hero({ reduced }: { reduced: boolean }) {
  const [wordIdx, setWordIdx] = useState(0);
  const [typed, setTyped] = useState(WORDS[0]);
  const [step, setStep] = useState(3);
  const score = useCountUp(782, true, reduced);

  useEffect(() => {
    if (reduced) return;
    const id = setInterval(() => setStep((s) => (s + 1) % 4), 1600);
    return () => clearInterval(id);
  }, [reduced]);

  useEffect(() => {
    if (reduced) { setTyped(WORDS[0]); return; }
    const word = WORDS[wordIdx];
    let i = 0; let deleting = false; let timer: ReturnType<typeof setTimeout>;
    const run = () => {
      if (!deleting) {
        i += 1; setTyped(word.slice(0, i));
        if (i === word.length) { deleting = true; timer = setTimeout(run, 1500); return; }
        timer = setTimeout(run, 65);
      } else {
        i -= 1; setTyped(word.slice(0, i));
        if (i === 0) { setWordIdx((w) => (w + 1) % WORDS.length); return; }
        timer = setTimeout(run, 35);
      }
    };
    timer = setTimeout(run, 200);
    return () => clearTimeout(timer);
  }, [wordIdx, reduced]);

  const steps = ["Connect", "Scan", "Analyze", "Report"];
  const rows: [string, number][] = [["GitHub projects", 82], ["DSA practice", 68], ["Consistency", 74], ["Certificates", 60]];
  const ring = 2 * Math.PI * 54;

  return (
    <section className="ds-grid-bg relative overflow-hidden">
      <div className="max-w-[1240px] mx-auto px-6 pt-14 pb-20 md:pt-20 md:pb-28 grid lg:grid-cols-[1.15fr_0.85fr] gap-14 items-center">
        <div>
          <Eyebrow>Developer analytics for colleges</Eyebrow>
          <h1 className="mt-6 font-bold leading-[0.98] tracking-tight text-[13.5vw] sm:text-7xl xl:text-[92px]">
            Your code already<br />tells a story.<br />
            <span className="font-serif italic font-normal text-electric ds-caret">{typed}</span>
          </h1>
          <p className="mt-7 text-lg text-white/75 max-w-xl leading-relaxed">
            Students connect GitHub, LeetCode, HackerRank, LinkedIn and certificates.
            DEVSCOPE turns scattered profiles into evidence-backed insights, one honest
            score, a progress report and a resume that updates itself.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link href="/login" className="bg-electric text-white rounded-full px-7 py-3.5 min-h-[48px] inline-flex items-center font-medium hover:bg-white hover:text-electric transition-colors">Analyze my profile →</Link>
            <Link href="/login" className="border border-white/30 rounded-full px-7 py-3.5 min-h-[48px] inline-flex items-center hover:border-white transition-colors">For teachers</Link>
          </div>
          <p className="mt-6 font-mono text-xs text-muted">NO PASSWORDS COLLECTED · MISSING DATA IS NEVER ZERO · TEACHERS SEE ONLY THEIR CLASS</p>
        </div>

        <div className="bg-charcoal/80 border border-white/10 rounded-[16px] p-6 md:p-7 ds-reveal is-in" aria-label="Sample DEVSCOPE score panel">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <p className="font-mono text-xs uppercase tracking-widest text-muted">Analyzer · sample student</p>
            <span className="font-mono text-[11px] border border-white/20 rounded-full px-2.5 py-1 text-muted">SAMPLE DATA</span>
          </div>
          <div className="mt-6 flex items-center gap-6">
            <div className="relative shrink-0">
              <svg width="132" height="132" viewBox="0 0 132 132" role="img" aria-label={`Sample score ${score} out of 1000`}>
                <circle cx="66" cy="66" r="54" fill="none" stroke="#3A3A3A" strokeWidth="10" />
                <circle cx="66" cy="66" r="54" fill="none" stroke="#0017FF" strokeWidth="10" strokeLinecap="round"
                  strokeDasharray={ring} strokeDashoffset={ring * (1 - score / 1000)}
                  transform="rotate(-90 66 66)" style={{ transition: "stroke-dashoffset .2s linear" }} />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-4xl font-bold tabular-nums">{score}</span>
                <span className="font-mono text-[11px] text-muted">/ 1000</span>
              </div>
            </div>
            <div className="flex-1 min-w-[160px] space-y-3.5">
              {rows.map(([label, pct]) => (
                <div key={label}>
                  <div className="flex justify-between text-sm"><span className="text-white/85">{label}</span><span className="font-mono text-muted">{pct}%</span></div>
                  <div className="h-1.5 bg-charcoal2 rounded-full mt-1.5 overflow-hidden">
                    <div className="h-full bg-electric rounded-full ds-bar" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-7 flex gap-2 flex-wrap" aria-hidden>
            {steps.map((s, i) => (
              <span key={s} className={`font-mono text-xs rounded-full px-3 py-1.5 border transition-colors ${i === step ? "bg-electric border-electric text-white" : "border-white/20 text-muted"}`}>
                {String(i + 1).padStart(2, "0")} {s}
              </span>
            ))}
          </div>
          <p className="mt-5 font-mono text-sm text-muted">$ devscope analyze <span className="text-white/80">--evidence-only</span></p>
          <p className="font-mono text-sm text-success">✓ every claim traced to a source + date</p>
        </div>
      </div>
      <div className="bg-electric overflow-hidden py-3" aria-hidden>
        <div className="ds-marquee flex whitespace-nowrap font-mono uppercase tracking-widest text-sm">
          {[0, 1].map((n) => (
            <span key={n} className="flex shrink-0">
              {[...SOURCES, "Evidence-backed", "Score /1000", "Auto resume", "Invite-only classes"].map((s) => (
                <span key={s} className="mx-6">{s} <span className="opacity-50">✦</span></span>
              ))}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

function Problem() {
  const stats: [string, string, string][] = [
    ["05", "scattered profiles", "GitHub here, LeetCode there, certificates in a drawer. Nobody sees the full student."],
    ["00", "proof behind claims", "A resume can say anything. Recruiters and teachers have no way to check what is real."],
    ["01", "honest score", "DEVSCOPE connects the evidence, shows its working, and labels what is missing — never zero."],
  ];
  return (
    <section className="bg-cream text-ink">
      <div className="max-w-[1240px] mx-auto px-6 py-20 md:py-28">
        <div className="ds-reveal">
          <Eyebrow dark>The problem</Eyebrow>
          <h2 className="mt-5 text-4xl md:text-6xl font-bold leading-[1.02] tracking-tight max-w-3xl">
            Talent is everywhere.<br /><span className="font-serif italic font-normal text-electric">Proof</span> is not.
          </h2>
        </div>
        <div className="mt-14 grid md:grid-cols-3 border-t border-ink/15">
          {stats.map(([num, label, body], i) => (
            <article key={label} className={`ds-reveal py-10 md:pr-10 ${i > 0 ? "md:border-l md:border-ink/15 md:pl-10" : ""} border-b md:border-b-0 border-ink/15`}>
              <p className="text-7xl md:text-8xl font-bold tracking-tight text-electric">{num}</p>
              <h3 className="mt-4 text-xl font-bold">{label}</h3>
              <p className="mt-2 text-ink/70 leading-relaxed">{body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function HowItWorks() {
  const [open, setOpen] = useState(0);
  const panels = [
    ["Connect", "One click for GitHub and LinkedIn. Public username + bio code for LeetCode and HackerRank. Upload certificates. No passwords, ever — different emails on each platform are fine."],
    ["Scan", "DEVSCOPE reads public evidence: repositories, languages, solved problems, streaks, badges, certificates. Every snapshot is stored with its source and date."],
    ["Analyze", "The Analyzer weighs projects, DSA, consistency, certificates and profile against a published rubric — and explains every point with the evidence behind it."],
    ["Report", "Students get a progress report and an auto-updated resume. Teachers see only their own class members, with the same evidence view."],
  ];
  return (
    <section id="how" className="max-w-[1240px] mx-auto px-6 py-20 md:py-28">
      <div className="ds-reveal flex flex-wrap items-end justify-between gap-6">
        <div>
          <Eyebrow>How it works</Eyebrow>
          <h2 className="mt-5 text-4xl md:text-6xl font-bold tracking-tight">Four steps.<br /><span className="font-serif italic font-normal text-electric">Zero</span> guesswork.</h2>
        </div>
        <p className="text-muted max-w-sm leading-relaxed">Tap a step to expand it. The same flow runs for every student, every sync.</p>
      </div>
      <div className="mt-12 flex flex-col lg:flex-row gap-3">
        {panels.map(([title, body], i) => {
          const active = open === i;
          return (
            <button key={title} type="button" onClick={() => setOpen(i)} aria-expanded={active}
              className={`ds-panel text-left rounded-[16px] border p-6 md:p-8 min-h-[180px] lg:min-h-[340px] flex flex-col justify-between transition-all duration-500 ${active ? "bg-electric border-electric lg:flex-[2.2]" : "bg-charcoal border-white/10 hover:border-white/30 lg:flex-1"}`}>
              <span className={`font-mono text-sm ${active ? "text-white/70" : "text-muted"}`}>{String(i + 1).padStart(2, "0")} / 04</span>
              <span>
                <span className="block text-3xl md:text-4xl font-bold tracking-tight">{title}</span>
                <span className={`block mt-3 leading-relaxed ${active ? "text-white/85 max-w-md" : "text-muted lg:hidden"}`}>{body}</span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

const DEMO = [
  { id: "github", label: "GitHub projects & code", weight: 300, frac: 0.82, insight: "Strong project evidence: 14 own repositories, TypeScript-led." },
  { id: "dsa", label: "DSA — LeetCode / HackerRank", weight: 250, frac: 0.68, insight: "Solid DSA base. Medium problems are the growth edge." },
  { id: "consistency", label: "Consistency & activity", weight: 150, frac: 0.74, insight: "Active 4–5 days a week across code and practice." },
  { id: "certificates", label: "Certificates", weight: 150, frac: 0.6, insight: "Two relevant certificates classified and dated." },
  { id: "linkedin", label: "LinkedIn / profile", weight: 100, frac: 0.55, insight: "Profile verified. Add project detail to strengthen it." },
  { id: "growth", label: "Growth trend", weight: 50, frac: 0.7, insight: "Score trending up over the last three syncs." },
] as const;

function Demo() {
  const [on, setOn] = useState<Record<string, boolean>>({ github: true, dsa: true, consistency: true, certificates: false, linkedin: false, growth: true });
  const { score, available, earned } = useMemo(() => {
    let a = 0, e = 0;
    DEMO.forEach((d) => { if (on[d.id]) { a += d.weight; e += d.weight * d.frac; } });
    return { available: a, earned: Math.round(e), score: a ? Math.round((e / a) * 1000) : 0 };
  }, [on]);
  const activeInsights = DEMO.filter((d) => on[d.id]);
  return (
    <section id="analyzer" className="bg-cream text-ink">
      <div className="max-w-[1240px] mx-auto px-6 py-20 md:py-28">
        <div className="ds-reveal">
          <Eyebrow dark>Try the Analyzer · sample data</Eyebrow>
          <h2 className="mt-5 text-4xl md:text-6xl font-bold tracking-tight max-w-3xl">Toggle a source.<br />Watch the score <span className="font-serif italic font-normal text-electric">explain itself.</span></h2>
          <p className="mt-5 text-ink/70 max-w-2xl leading-relaxed">This is the fairness rule in action: a missing source is excluded and labelled unavailable — it is never scored as zero.</p>
        </div>
        <div className="mt-12 grid lg:grid-cols-[0.9fr_1.1fr] gap-6 items-start">
          <div className="bg-ink text-white rounded-[16px] p-7 md:p-9 ds-reveal">
            <p className="font-mono text-xs uppercase tracking-widest text-muted">DEVSCOPE score · sample</p>
            <p className="mt-4 text-7xl md:text-8xl font-bold tabular-nums tracking-tight">{available ? score : "—"}<span className="text-2xl text-muted font-mono"> /1000</span></p>
            <p className="mt-3 font-mono text-sm text-muted">{earned} pts earned · {available} of 1000 weight available</p>
            <div className="mt-7 space-y-2.5">
              {activeInsights.length ? activeInsights.map((d) => (
                <p key={d.id} className="text-sm text-white/85 border-l-2 border-electric pl-3">{d.insight}</p>
              )) : <p className="text-sm text-muted">Connect a source to see evidence-backed insights.</p>}
            </div>
          </div>
          <div className="space-y-3">
            {DEMO.map((d) => {
              const active = !!on[d.id];
              return (
                <div key={d.id} className={`ds-reveal rounded-[14px] border p-5 flex items-center gap-4 transition-colors ${active ? "bg-white/60 border-ink/20" : "border-ink/15 opacity-75"}`}>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap justify-between gap-2">
                      <h3 className="font-bold">{d.label}</h3>
                      <span className="font-mono text-sm">{active ? `${Math.round(d.weight * d.frac)} / ${d.weight}` : "unavailable"}</span>
                    </div>
                    <div className="h-1.5 bg-ink/10 rounded-full mt-3 overflow-hidden">
                      <div className="h-full bg-electric rounded-full transition-all duration-500" style={{ width: active ? `${d.frac * 100}%` : "0%" }} />
                    </div>
                  </div>
                  <button type="button" role="switch" aria-checked={active} aria-label={`Toggle ${d.label}`}
                    onClick={() => setOn((s) => ({ ...s, [d.id]: !s[d.id] }))}
                    className={`shrink-0 w-14 h-8 rounded-full p-1 transition-colors ${active ? "bg-electric" : "bg-ink/25"}`}>
                    <span className={`block w-6 h-6 rounded-full bg-white transition-transform ${active ? "translate-x-6" : ""}`} />
                  </button>
                </div>
              );
            })}
            <p className="font-mono text-xs text-ink/55 pt-1">SAMPLE STUDENT · REAL SCORES USE ONLY YOUR CONNECTED EVIDENCE</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function Outcomes() {
  return (
    <section className="max-w-[1240px] mx-auto px-6 py-20 md:py-28">
      <div className="ds-reveal">
        <Eyebrow>For students</Eyebrow>
        <h2 className="mt-5 text-4xl md:text-6xl font-bold tracking-tight">Built to make progress <span className="font-serif italic font-normal text-electric">visible.</span></h2>
      </div>
      <div className="mt-12 grid md:grid-cols-3 gap-4">
        <article className="ds-reveal md:col-span-2 bg-electric rounded-[16px] p-8 md:p-10 min-h-[280px] flex flex-col justify-between">
          <p className="font-mono text-xs uppercase tracking-widest text-white/70">01 / Evidence exhibits</p>
          <div>
            <h3 className="text-3xl md:text-4xl font-bold tracking-tight max-w-lg">Every claim traces to a source, with a date.</h3>
            <p className="mt-3 text-white/85 max-w-lg leading-relaxed">No invented resume lines. If DEVSCOPE says it, the exhibit behind it is one click away.</p>
          </div>
        </article>
        <article className="ds-reveal bg-charcoal border border-white/10 rounded-[16px] p-8">
          <p className="font-mono text-xs uppercase tracking-widest text-muted">02 / Weak topics</p>
          <h3 className="mt-16 text-2xl font-bold">Find the gap before the interview does.</h3>
          <p className="mt-2 text-muted leading-relaxed">DSA topics, languages and consistency — made visible, with next steps.</p>
        </article>
        <article className="ds-reveal bg-charcoal border border-white/10 rounded-[16px] p-8">
          <p className="font-mono text-xs uppercase tracking-widest text-muted">03 / Growth</p>
          <h3 className="mt-16 text-2xl font-bold">A score that moves when you do.</h3>
          <p className="mt-2 text-muted leading-relaxed">Syncs keep last-good data on failure and track trend over time.</p>
        </article>
        <article className="ds-reveal md:col-span-2 bg-cream text-ink rounded-[16px] p-8 md:p-10 grid sm:grid-cols-2 gap-8 items-center">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-ink/60">04 / Auto resume</p>
            <h3 className="mt-4 text-3xl font-bold tracking-tight">A resume that updates itself.</h3>
            <p className="mt-3 text-ink/70 leading-relaxed">Generated only from supported evidence. Connect a new project, sync, download the fresh PDF.</p>
            <Link href="/login" className="mt-6 inline-flex bg-electric text-white rounded-full px-6 py-3 min-h-[44px] items-center hover:bg-ink transition-colors">Start free →</Link>
          </div>
          <div className="bg-white rounded-[10px] border border-ink/10 p-6 rotate-1 shadow-none" aria-label="Sample resume preview">
            <p className="font-bold text-lg">Sample Student</p>
            <p className="font-mono text-[11px] text-ink/55">DEVSCOPE 782/1000 · SAMPLE</p>
            <div className="mt-4 space-y-2" aria-hidden>
              {[92, 78, 85, 60].map((w) => <div key={w} className="h-2 bg-ink/10 rounded" style={{ width: `${w}%` }} />)}
            </div>
            <p className="mt-4 text-sm text-ink/70">Projects · DSA · Certificates — evidence attached.</p>
          </div>
        </article>
      </div>
    </section>
  );
}

function Teacher() {
  const roster: [string, string, string][] = [
    ["Sample Student A", "782", "Synced today"],
    ["Sample Student B", "694", "Synced yesterday"],
    ["Sample Student C", "—", "GitHub not connected"],
  ];
  return (
    <section id="teachers" className="bg-electric">
      <div className="max-w-[1240px] mx-auto px-6 py-20 md:py-28 grid lg:grid-cols-2 gap-14 items-center">
        <div className="ds-reveal">
          <p className="font-mono uppercase tracking-[0.14em] text-xs text-white/70">{"// For teachers & colleges"}</p>
          <h2 className="mt-5 text-4xl md:text-6xl font-bold tracking-tight leading-[1.02]">Your class.<br /><span className="font-serif italic font-normal">Only</span> your class.</h2>
          <p className="mt-6 text-white/85 text-lg leading-relaxed max-w-lg">
            Create an invite-only class, share one link, and see each member&apos;s Analyzer,
            progress report and resume. Privacy is enforced on the backend — a teacher can
            never browse students outside their classes.
          </p>
          <Link href="/login" className="mt-8 inline-flex bg-white text-electric rounded-full px-7 py-3.5 min-h-[48px] items-center font-medium hover:bg-ink hover:text-white transition-colors">Create a class →</Link>
        </div>
        <div className="ds-reveal bg-ink rounded-[16px] p-6 md:p-8 border border-white/15">
          <div className="flex justify-between items-center gap-3">
            <p className="font-mono text-xs uppercase tracking-widest text-muted">Class roster · sample</p>
            <span className="font-mono text-[11px] border border-white/20 rounded-full px-2.5 py-1 text-muted">INVITE-ONLY</span>
          </div>
          <div className="mt-6 divide-y divide-white/10">
            {roster.map(([name, score, status]) => (
              <div key={name} className="py-4 flex items-center justify-between gap-4">
                <div><p className="font-medium">{name}</p><p className="text-sm text-muted">{status}</p></div>
                <p className="text-2xl font-bold tabular-nums">{score}<span className="font-mono text-[11px] text-muted"> /1000</span></p>
              </div>
            ))}
          </div>
          <p className="mt-5 font-mono text-xs text-muted">MISSING SOURCE = UNAVAILABLE, NEVER ZERO</p>
        </div>
      </div>
    </section>
  );
}

function Privacy() {
  const items = [
    ["No passwords, ever", "GitHub and LinkedIn use official OAuth. LeetCode and HackerRank use public usernames with bio-code proof."],
    ["Student isolation", "Students see only their own data. Teachers see only assigned class members — rechecked on every request."],
    ["Secrets stay secret", "Provider keys live in a server-side locker, never in the browser or the code repository."],
    ["Honest by design", "Unavailable is labelled unavailable. Certificate extraction is not claimed as authenticity proof."],
  ];
  return (
    <section className="max-w-[1240px] mx-auto px-6 py-20 md:py-28">
      <div className="ds-reveal">
        <Eyebrow>Privacy & security</Eyebrow>
        <h2 className="mt-5 text-4xl md:text-6xl font-bold tracking-tight">Trust is the <span className="font-serif italic font-normal text-electric">product.</span></h2>
      </div>
      <div className="mt-12 grid sm:grid-cols-2 lg:grid-cols-4 border-t border-white/10">
        {items.map(([title, body], i) => (
          <article key={title} className="ds-reveal py-9 lg:px-7 lg:first:pl-0 border-b lg:border-b-0 border-white/10 lg:border-l lg:first:border-l-0">
            <p className="font-mono text-sm text-electric">{String(i + 1).padStart(2, "0")}</p>
            <h3 className="mt-4 text-xl font-bold">{title}</h3>
            <p className="mt-2 text-muted leading-relaxed">{body}</p>
          </article>
        ))}
      </div>
      <div className="mt-14 grid md:grid-cols-3 gap-4">
        {[
          ["“Finally, one place that shows what I actually built — with proof.”", "Sample student voice"],
          ["“I can see who needs a nudge before the semester ends.”", "Sample teacher voice"],
          ["“The missing-is-not-zero rule is why I trust the score.”", "Sample student voice"],
        ].map(([quote, who]) => (
          <figure key={quote} className="ds-reveal bg-charcoal border border-white/10 rounded-[16px] p-7">
            <blockquote className="text-lg leading-relaxed">{quote}</blockquote>
            <figcaption className="mt-5 font-mono text-xs uppercase tracking-widest text-muted">{who} · illustrative</figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

function Faq() {
  const [open, setOpen] = useState(0);
  const faqs = [
    ["Do you need my passwords?", "Never. GitHub and LinkedIn connect through their official login pages. LeetCode and HackerRank are read from your public profile after a bio-code ownership check."],
    ["What if my accounts use different emails?", "No problem. Connections link to your DEVSCOPE account, not to an email address."],
    ["What happens if a source is missing?", "It is labelled unavailable and excluded from the score weight. Missing is never counted as zero."],
    ["Who can see my data?", "You, and teachers of classes you joined. Teachers cannot see students outside their own classes."],
    ["Is the resume really automatic?", "Yes — it is generated from connected evidence and refreshed after syncs. It never invents facts that evidence does not support."],
  ];
  return (
    <section id="faq" className="bg-cream text-ink">
      <div className="max-w-[1240px] mx-auto px-6 py-20 md:py-28 grid lg:grid-cols-[0.8fr_1.2fr] gap-12">
        <div className="ds-reveal">
          <Eyebrow dark>Questions</Eyebrow>
          <h2 className="mt-5 text-4xl md:text-6xl font-bold tracking-tight">Asked often.<br /><span className="font-serif italic font-normal text-electric">Answered</span> plainly.</h2>
        </div>
        <div className="divide-y divide-ink/15 border-y border-ink/15">
          {faqs.map(([q, a], i) => {
            const active = open === i;
            return (
              <div key={q}>
                <button type="button" aria-expanded={active} onClick={() => setOpen(active ? -1 : i)}
                  className="w-full flex items-center justify-between gap-4 text-left py-6 min-h-[56px]">
                  <span className="text-lg md:text-xl font-bold">{q}</span>
                  <span aria-hidden className={`shrink-0 w-9 h-9 rounded-full border border-ink/25 flex items-center justify-center text-xl transition-transform duration-300 ${active ? "rotate-45 bg-electric text-white border-electric" : ""}`}>+</span>
                </button>
                <div className={`grid transition-all duration-300 ${active ? "grid-rows-[1fr] pb-6" : "grid-rows-[0fr]"}`}>
                  <p className="overflow-hidden text-ink/70 leading-relaxed max-w-2xl">{a}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function CtaFooter() {
  return (
    <>
      <section className="bg-electric overflow-hidden">
        <div className="max-w-[1240px] mx-auto px-6 py-20 md:py-28 text-center ds-reveal">
          <p className="font-mono uppercase tracking-[0.14em] text-xs text-white/70">{"// Start in minutes"}</p>
          <h2 className="mt-6 font-bold tracking-tight leading-[0.98] text-[12vw] sm:text-7xl xl:text-[88px]">
            Prove what<br /><span className="font-serif italic font-normal">you built.</span>
          </h2>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <Link href="/login" className="bg-white text-electric rounded-full px-8 py-4 min-h-[52px] inline-flex items-center font-medium hover:bg-ink hover:text-white transition-colors">Analyze my profile →</Link>
            <Link href="/login" className="border border-white/40 rounded-full px-8 py-4 min-h-[52px] inline-flex items-center hover:border-white transition-colors">I&apos;m a teacher</Link>
          </div>
        </div>
      </section>
      <footer className="max-w-[1240px] mx-auto px-6 pt-16 pb-4">
        <div className="grid md:grid-cols-[1.4fr_1fr_1fr_1fr] gap-10 pb-12 border-b border-white/10">
          <div>
            <p className="font-mono tracking-widest">{"// DEVSCOPE"}</p>
            <p className="mt-4 text-muted max-w-xs leading-relaxed">Evidence-backed developer analytics for students, teachers and colleges.</p>
          </div>
          {[
            ["Product", [["How it works", "#how"], ["Analyzer demo", "#analyzer"], ["For teachers", "#teachers"], ["FAQ", "#faq"]]],
            ["Students", [["Log in", "/login"], ["Get started", "/login"], ["Analyzer demo", "#analyzer"]]],
            ["Teachers", [["Create a class", "/login"], ["Log in", "/login"], ["Privacy", "#faq"]]],
          ].map(([title, links]) => (
            <nav key={title as string} aria-label={title as string}>
              <p className="font-mono text-xs uppercase tracking-widest text-muted">{title as string}</p>
              <ul className="mt-4 space-y-2.5">
                {(links as [string, string][]).map(([label, href]) => (
                  <li key={label}><Link href={href} className="text-white/80 hover:text-white">{label}</Link></li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <p className="py-6 font-mono text-xs text-muted flex flex-wrap gap-x-6 gap-y-2">
          <span>© 2026 DEVSCOPE</span><span>MISSING IS NEVER ZERO</span><span>SAMPLE DATA LABELLED AS SAMPLE</span>
        </p>
      </footer>
    </>
  );
}

export default function HomePage() {
  const reduced = useReducedMotion();
  const ref = useReveal();
  return (
    <div ref={ref} className="ds-home overflow-x-clip">
      <Hero reduced={reduced} />
      <Problem />
      <HowItWorks />
      <Demo />
      <Outcomes />
      <Teacher />
      <Privacy />
      <Faq />
      <CtaFooter />
    </div>
  );
}
