"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

/* DEVSCOPE home v3 — booleansequence style, elaborated.
   Living two-value cellular field (+/−, 0/1, >/<) in electric blue on ink,
   giant DEV/SCOPE type, mono micro-labels, numbered sections, sticky panels,
   cream sections. Full detail kept from previous home. Home page only. */

const WORDS = ["verified.", "understood.", "scored.", "believed."];
const SOURCES = ["GitHub", "LeetCode", "HackerRank", "LinkedIn", "Certificates"];
type GlyphPair = ["+" | "0" | ">", "−" | "1" | "<"];
const GLYPHS: { label: string; pair: GlyphPair }[] = [
  { label: "+/−", pair: ["+", "−"] },
  { label: "0/1", pair: ["0", "1"] },
  { label: ">/<", pair: [">", "<"] },
];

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
      { threshold: 0.1 }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  return ref;
}

function useCountUp(target: number, reduced: boolean) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (reduced) { setValue(target); return; }
    let raf = 0; const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / 1500);
      setValue(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, reduced]);
  return value;
}

/* Living two-value field. Efficient: throttled fps, pauses offscreen /
   hidden tab / reduced motion (single static frame), lighter on mobile. */
function FieldCanvas({ pair, paused, reduced, light = false, className = "" }: {
  pair: GlyphPair; paused: boolean; reduced: boolean; light?: boolean; className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef({ pair, paused, reduced, light });
  stateRef.current = { pair, paused, reduced, light };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0, running = true, visible = true, last = 0, t = Math.random() * 100;
    let cols = 0, rows = 0, cell = 26, w = 0, h = 0;
    let cells: Float32Array = new Float32Array(0);
    const mouse = { x: -9999, y: -9999 };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      w = rect.width; h = rect.height;
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cell = w < 640 ? 34 : 26;
      cols = Math.ceil(w / cell); rows = Math.ceil(h / cell);
      cells = new Float32Array(cols * rows);
      for (let i = 0; i < cells.length; i++) cells[i] = Math.random();
      draw(0);
    };

    const draw = (time: number) => {
      const { pair: [on, off] } = stateRef.current;
      ctx.clearRect(0, 0, w, h);
      ctx.font = `${Math.round(cell * 0.62)}px "IBM Plex Mono", monospace`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const i = y * cols + x;
          const px = x * cell + cell / 2, py = y * cell + cell / 2;
          const wave = Math.sin(x * 0.32 + time * 0.9) + Math.cos(y * 0.4 - time * 0.7) + Math.sin((x + y) * 0.16 + time * 0.55);
          const dx = px - mouse.x, dy = py - mouse.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          const cursorBoost = dist < 190 ? (1 - dist / 190) * 2.2 : 0;
          const v = wave + (cells[i] - 0.5) * 1.6 + cursorBoost;
          const isOn = v > 0.45;
          const strength = Math.min(1, Math.abs(v) / 2.4);
          // Per-cell blink: each cell pulses on its own phase so the
          // field visibly twinkles/flips like the concept demo.
          const blink = 0.55 + 0.45 * Math.sin(time * 3.2 + cells[i] * 12.56 + x * 0.35 + y * 0.21);
          if (isOn) {
            ctx.fillStyle = stateRef.current.light ? `rgba(242,237,227,${(0.35 + strength * 0.65) * blink})` : `rgba(0,23,255,${Math.min(1, (0.45 + strength * 0.7) * blink + cursorBoost * 0.25)})`;
            ctx.fillText(on, px, py);
          } else if (strength > 0.22) {
            ctx.fillStyle = `rgba(168,168,168,${(0.12 + strength * 0.3) * blink})`;
            ctx.fillText(off, px, py);
          }
        }
      }
    };

    const loop = (now: number) => {
      if (!running) return;
      raf = requestAnimationFrame(loop);
      const s = stateRef.current;
      if (s.paused || s.reduced || !visible || document.hidden) return;
      if (now - last < 50) return; // ~20fps so blinking is clearly visible
      last = now; t += 0.16;
      // cellular drift: ~3% of cells flip each tick — visibly alive
      const flips = Math.max(24, Math.floor(cells.length * 0.03));
      for (let k = 0; k < flips; k++) {
        const i = Math.floor(Math.random() * cells.length);
        if (cells.length) cells[i] = Math.random();
      }
      draw(t);
    };

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouse.x = e.clientX - rect.left; mouse.y = e.clientY - rect.top;
    };
    const onLeave = () => { mouse.x = -9999; mouse.y = -9999; };
    const io = new IntersectionObserver((es) => { visible = es[0]?.isIntersecting ?? true; }, { threshold: 0.02 });
    io.observe(canvas);
    resize();
    raf = requestAnimationFrame(loop);
    window.addEventListener("resize", resize);
    canvas.parentElement?.addEventListener("pointermove", onMove);
    canvas.parentElement?.addEventListener("pointerleave", onLeave);
    return () => {
      running = false; cancelAnimationFrame(raf); io.disconnect();
      window.removeEventListener("resize", resize);
      canvas.parentElement?.removeEventListener("pointermove", onMove);
      canvas.parentElement?.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  // redraw once when glyph pair changes while paused/reduced
  useEffect(() => {
    if (paused || reduced) window.dispatchEvent(new Event("resize"));
  }, [pair, paused, reduced]);

  return <canvas ref={canvasRef} aria-hidden className={`absolute inset-0 h-full w-full ${className}`} />;
}

function SectionLabel({ n, children, dark = false }: { n: string; children: React.ReactNode; dark?: boolean }) {
  return (
    <p className={`font-mono uppercase tracking-[0.16em] text-xs flex items-center gap-3 ${dark ? "text-ink/60" : "text-muted"}`}>
      <span className="text-electric font-medium">[{n}]</span> {"//"} {children}
      <span aria-hidden className={`h-px flex-1 ${dark ? "bg-ink/15" : "bg-white/10"}`} />
    </p>
  );
}

function ProgressRail({ reduced }: { reduced: boolean }) {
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
    return () => { window.removeEventListener("scroll", onScroll); cancelAnimationFrame(raf); };
  }, []);
  return (
    <div aria-hidden className="hidden xl:flex fixed right-5 top-1/2 -translate-y-1/2 z-40 flex-col items-center gap-3 font-mono text-[10px] text-muted">
      <span className="[writing-mode:vertical-rl] tracking-[0.2em]">ALT {String(Math.round(pct * 1000)).padStart(4, "0")}M</span>
      <span className="relative block w-px h-44 bg-white/15 overflow-hidden">
        <span className="absolute top-0 left-0 w-full bg-electric" style={{ height: `${pct * 100}%`, transition: reduced ? "none" : "height .15s linear" }} />
      </span>
      <span>{Math.round(pct * 100)}%</span>
    </div>
  );
}

function Hero({ reduced }: { reduced: boolean }) {
  const [glyphIdx, setGlyphIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [wordIdx, setWordIdx] = useState(0);
  const [typed, setTyped] = useState(WORDS[0]);
  const [step, setStep] = useState(3);
  const score = useCountUp(782, reduced);

  useEffect(() => {
    if (reduced) return;
    const id = setInterval(() => setStep((s) => (s + 1) % 4), 1600);
    return () => clearInterval(id);
  }, [reduced]);

  useEffect(() => {
    if (reduced) { setTyped(WORDS[0]); return; }
    const word = WORDS[wordIdx];
    let i = 0, deleting = false;
    let timer: ReturnType<typeof setTimeout>;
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
    <section className="relative overflow-hidden bg-ink">
      <FieldCanvas pair={GLYPHS[glyphIdx].pair} paused={paused} reduced={reduced} />
      <div aria-hidden className="absolute inset-0 bg-ink/20 pointer-events-none" />
      <div className="relative max-w-[1240px] mx-auto px-6 pt-10 pb-16 md:pt-14 md:pb-24">
        {/* micro-label bar + glyph controls */}
        <div className="flex flex-wrap items-center justify-between gap-4 font-mono text-[11px] uppercase tracking-[0.16em] text-muted">
          <p>{"// Developer analytics for colleges"} <span className="text-electric">●</span> EST. 2026 · PUNE, IN</p>
          <div className="flex items-center gap-2" role="group" aria-label="Field glyph controls">
            {GLYPHS.map((g, i) => (
              <button key={g.label} type="button" aria-pressed={glyphIdx === i} onClick={() => setGlyphIdx(i)}
                className={`min-h-[36px] px-3 rounded-full border transition-colors ${glyphIdx === i ? "bg-electric border-electric text-white" : "border-white/25 text-muted hover:border-white hover:text-white"}`}>
                {g.label}
              </button>
            ))}
            <button type="button" aria-pressed={paused} aria-label={paused ? "Play field animation" : "Pause field animation"}
              title={paused ? "Play field animation" : "Pause field animation"}
              onClick={() => setPaused((p) => !p)}
              className={`min-h-[36px] px-3 rounded-full border transition-colors inline-flex items-center gap-2 ${paused ? "bg-electric border-electric text-white" : "border-white/25 text-muted hover:border-white hover:text-white"}`}>
              {paused ? (
                <svg aria-hidden width="10" height="12" viewBox="0 0 10 12" fill="currentColor"><path d="M0 0 L10 6 L0 12 Z" /></svg>
              ) : (
                <svg aria-hidden width="10" height="12" viewBox="0 0 10 12" fill="currentColor"><rect x="0" y="0" width="3.5" height="12" /><rect x="6.5" y="0" width="3.5" height="12" /></svg>
              )}
              <span>{paused ? "Play" : "Pause"}</span>
            </button>
          </div>
        </div>

        <h1 className="mt-10 font-bold uppercase leading-[0.84] tracking-[-0.02em] text-[19vw] sm:text-[150px] xl:text-[196px] select-none">
          DEV<br />
          <span className="text-electric">SCOPE</span>
          <span aria-hidden className="text-white/25">+</span>
        </h1>

        <div className="mt-10 grid lg:grid-cols-[1.1fr_0.9fr] gap-12 items-start">
          <div>
            <p className="text-2xl md:text-[34px] font-bold leading-tight tracking-tight">
              Your code already tells a story.{" "}
              <span className="font-serif italic font-normal text-electric ds-caret">{typed}</span>
            </p>
            <p className="mt-5 text-lg text-white/75 max-w-xl leading-relaxed">
              Students connect GitHub, LeetCode, HackerRank, LinkedIn and certificates.
              DEVSCOPE turns scattered profiles into evidence-backed insights, one honest
              score, a progress report and a resume that updates itself.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/login" className="bg-electric text-white rounded-full px-7 py-3.5 min-h-[48px] inline-flex items-center font-medium hover:bg-white hover:text-electric transition-colors">Analyze my profile →</Link>
              <Link href="/login" className="border border-white/30 bg-ink/40 rounded-full px-7 py-3.5 min-h-[48px] inline-flex items-center hover:border-white transition-colors">For teachers</Link>
            </div>
            <p className="mt-6 font-mono text-xs text-muted">NO PASSWORDS COLLECTED · MISSING DATA IS NEVER ZERO · TEACHERS SEE ONLY THEIR CLASS</p>
            <p className="mt-8 font-mono text-xs text-muted" aria-hidden>SCROLL ↓ · MOVE CURSOR THROUGH THE FIELD</p>
          </div>

          <div className="bg-ink/85 backdrop-blur border border-white/15 rounded-[16px] p-6 md:p-7" aria-label="Sample DEVSCOPE score panel">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <p className="font-mono text-xs uppercase tracking-widest text-muted">Analyzer · sample student</p>
              <span className="font-mono text-[11px] border border-white/20 rounded-full px-2.5 py-1 text-muted">SAMPLE DATA</span>
            </div>
            <div className="mt-6 flex items-center gap-6 flex-wrap">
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
              <div className="flex-1 min-w-[170px] space-y-3.5">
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
      </div>
      <div className="relative bg-electric overflow-hidden py-3" aria-hidden>
        <div className="ds-marquee flex whitespace-nowrap font-mono uppercase tracking-widest text-sm">
          {[0, 1].map((n) => (
            <span key={n} className="flex shrink-0">
              {[...SOURCES, "Evidence-backed", "Score /1000", "Auto resume", "Invite-only classes"].map((s) => (
                <span key={s} className="mx-6">{s} <span className="opacity-50">+</span></span>
              ))}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

function Signal() {
  const facts: [string, string][] = [
    ["5", "sources, one profile"],
    ["/1000", "published rubric"],
    ["0", "passwords collected"],
    ["1", "honest score"],
  ];
  return (
    <section className="max-w-[1240px] mx-auto px-6 py-20 md:py-28">
      <SectionLabel n="01">The signal</SectionLabel>
      <h2 className="ds-reveal mt-8 text-4xl md:text-7xl font-bold leading-[0.98] tracking-tight max-w-4xl">
        Every student is a field of <span className="text-electric">+</span> and <span className="text-muted">−</span>.
        We read the pattern — <span className="font-serif italic font-normal text-electric">with proof.</span>
      </h2>
      <p className="ds-reveal mt-6 text-lg text-muted max-w-2xl leading-relaxed">
        A commit here, a solved problem there, a certificate, a streak. Alone they are noise.
        Connected and dated, they become evidence a teacher can act on and a student can trust.
      </p>
      <div className="mt-14 grid grid-cols-2 lg:grid-cols-4 border border-white/10">
        {facts.map(([num, label], i) => (
          <div key={label} className={`ds-reveal p-7 md:p-9 ${i > 0 ? "border-l border-white/10" : ""} ${i >= 2 ? "border-t lg:border-t-0 border-white/10" : ""} ${i === 2 ? "border-l-0 lg:border-l" : ""}`}>
            <p className="text-5xl md:text-6xl font-bold tracking-tight text-electric">{num}</p>
            <p className="mt-3 font-mono text-xs uppercase tracking-widest text-muted">{label}</p>
          </div>
        ))}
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
        <SectionLabel n="02" dark>The problem</SectionLabel>
        <h2 className="ds-reveal mt-8 text-4xl md:text-6xl font-bold leading-[1.02] tracking-tight max-w-3xl">
          Talent is everywhere.<br /><span className="font-serif italic font-normal text-electric">Proof</span> is not.
        </h2>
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

function ClassMap() {
  const [hover, setHover] = useState<number | null>(null);
  // deterministic sample class: 48 students, score band per cell
  const cells = useMemo(() => Array.from({ length: 48 }, (_, i) => {
    const v = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
    return v < 0.14 ? -1 : Math.round(420 + v * 520);
  }), []);
  const band = (s: number) => s < 0 ? "bg-charcoal text-muted" : s >= 750 ? "bg-electric text-white" : s >= 600 ? "bg-electric/55 text-white" : "bg-charcoal2 text-white/70";
  return (
    <section className="max-w-[1240px] mx-auto px-6 py-20 md:py-28">
      <SectionLabel n="03">From above · sample class</SectionLabel>
      <div className="mt-8 grid lg:grid-cols-[0.9fr_1.1fr] gap-12 items-start">
        <div className="ds-reveal lg:sticky lg:top-24">
          <h2 className="text-4xl md:text-6xl font-bold tracking-tight leading-[1.02]">
            See the whole class.<br /><span className="font-serif italic font-normal text-electric">Spot who needs help.</span>
          </h2>
          <p className="mt-6 text-muted text-lg leading-relaxed max-w-md">
            Each cell is one student. Bright cells are thriving, dim cells need a nudge,
            dark cells have not connected a source yet — labelled, never punished with zero.
          </p>
          <p className="mt-6 font-mono text-sm text-muted" aria-live="polite">
            {hover === null ? "HOVER A CELL · SAMPLE DATA" : cells[hover] < 0 ? `STUDENT ${String(hover + 1).padStart(2, "0")} · SOURCE UNAVAILABLE` : `STUDENT ${String(hover + 1).padStart(2, "0")} · ${cells[hover]}/1000 SAMPLE`}
          </p>
          <Link href="/login" className="mt-8 inline-flex bg-electric text-white rounded-full px-7 py-3.5 min-h-[48px] items-center font-medium hover:bg-white hover:text-electric transition-colors">Create a class →</Link>
        </div>
        <div className="ds-reveal grid grid-cols-6 sm:grid-cols-8 gap-1.5" role="img" aria-label="Sample class map of 48 students by score band">
          {cells.map((s, i) => (
            <button key={i} type="button" aria-label={s < 0 ? `Sample student ${i + 1}, source unavailable` : `Sample student ${i + 1}, score ${s}`}
              onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onMouseLeave={() => setHover(null)} onBlur={() => setHover(null)}
              className={`aspect-square rounded-[6px] font-mono text-sm flex items-center justify-center transition-transform duration-150 hover:scale-110 focus:scale-110 ${band(s)}`}>
              {s < 0 ? "−" : "+"}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

function HowItWorks({ reduced }: { reduced: boolean }) {
  const [open, setOpen] = useState(0);
  const panels: [string, string, string][] = [
    ["Connect", "+", "One click for GitHub and LinkedIn. Public username + bio code for LeetCode and HackerRank. Upload certificates. No passwords, ever — different emails on each platform are fine."],
    ["Verify", "✓", "OAuth proves ownership automatically. For public profiles, a small code in the bio proves the account is really the student's. Name mismatches get a soft warning, not a block."],
    ["Analyse", "∑", "The Analyzer reads public evidence — repositories, languages, solved problems, streaks, badges, certificates — stores dated snapshots, and weighs them against a published rubric."],
    ["Grow", "↗", "Students get a progress report, next steps and an auto-updated resume. Teachers see only their own class members, with the same evidence view. Syncs keep last-good data on failure."],
  ];
  return (
    <section id="how" className="border-y border-white/10">
      <div className="max-w-[1240px] mx-auto px-6 py-20 md:py-28">
        <SectionLabel n="04">How it works</SectionLabel>
        <div className="mt-8 grid lg:grid-cols-[1fr_380px] gap-12 items-start">
          <div>
            <h2 className="ds-reveal text-4xl md:text-6xl font-bold tracking-tight">Four verbs.<br /><span className="font-serif italic font-normal text-electric">Zero</span> guesswork.</h2>
            <div className="mt-12 divide-y divide-white/10 border-y border-white/10">
              {panels.map(([title, glyph, body], i) => {
                const active = open === i;
                return (
                  <div key={title}>
                    <button type="button" onClick={() => setOpen(i)} aria-expanded={active}
                      className="w-full flex items-baseline gap-5 text-left py-6 min-h-[64px] group">
                      <span className="font-mono text-sm text-electric">{String(i + 1).padStart(2, "0")}</span>
                      <span className={`text-4xl md:text-6xl font-bold uppercase tracking-tight transition-colors ${active ? "text-white" : "text-white/35 group-hover:text-white/70"}`}>{title}</span>
                      <span aria-hidden className={`ml-auto font-mono text-2xl ${active ? "text-electric" : "text-muted"}`}>{glyph}</span>
                    </button>
                    <div className={`grid transition-all duration-400 ${active ? "grid-rows-[1fr] pb-7" : "grid-rows-[0fr]"}`}>
                      <p className="overflow-hidden text-muted text-lg leading-relaxed max-w-2xl pl-12">{body}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="ds-reveal relative hidden lg:block lg:sticky lg:top-24 h-[520px] rounded-[16px] border border-white/10 overflow-hidden bg-ink">
            <FieldCanvas pair={["+", "−"]} paused={false} reduced={reduced} />
            <div className="absolute inset-x-0 bottom-0 p-6 bg-ink/80 backdrop-blur border-t border-white/10">
              <p className="font-mono text-xs uppercase tracking-widest text-muted">Live field · evidence accumulating</p>
              <p className="mt-2 text-white/85">Every <span className="text-electric font-mono">+</span> is a dated piece of proof. Every <span className="font-mono">−</span> is simply not connected yet.</p>
            </div>
          </div>
        </div>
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
        <SectionLabel n="05" dark>Try the Analyzer · sample data</SectionLabel>
        <h2 className="ds-reveal mt-8 text-4xl md:text-6xl font-bold tracking-tight max-w-3xl">Toggle a source.<br />Watch the score <span className="font-serif italic font-normal text-electric">explain itself.</span></h2>
        <p className="ds-reveal mt-5 text-ink/70 max-w-2xl leading-relaxed">This is the fairness rule in action: a missing source is excluded and labelled unavailable — it is never scored as zero. The rubric is published, the maths is shown.</p>
        <div className="mt-12 grid lg:grid-cols-[0.9fr_1.1fr] gap-6 items-start">
          <div className="bg-ink text-white rounded-[16px] p-7 md:p-9 ds-reveal lg:sticky lg:top-24">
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
            <div className="ds-reveal rounded-[14px] border border-ink/15 p-5">
              <p className="font-mono text-xs uppercase tracking-widest text-ink/55">Published rubric · /1000</p>
              <p className="mt-3 font-mono text-sm leading-loose">
                GITHUB 300 · DSA 250 · CONSISTENCY 150<br />
                CERTIFICATES 150 · LINKEDIN 100 · GROWTH 50
              </p>
              <p className="mt-2 text-sm text-ink/65">Platform scores stay separate. Missing weight is removed and the rest renormalised — try switching everything off: no score, not zero.</p>
            </div>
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
      <SectionLabel n="06">For students</SectionLabel>
      <h2 className="ds-reveal mt-8 text-4xl md:text-6xl font-bold tracking-tight">Built to make progress <span className="font-serif italic font-normal text-electric">visible.</span></h2>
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
          <div className="bg-white rounded-[10px] border border-ink/10 p-6 rotate-1" aria-label="Sample resume preview">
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
      <div className="max-w-[1240px] mx-auto px-6 py-20 md:py-28">
        <p className="font-mono uppercase tracking-[0.16em] text-xs text-white/70 flex items-center gap-3">
          <span className="font-medium">[07]</span> {"// For teachers & colleges"}
          <span aria-hidden className="h-px flex-1 bg-white/25" />
        </p>
        <div className="mt-8 grid lg:grid-cols-2 gap-14 items-center">
          <div className="ds-reveal">
            <h2 className="text-4xl md:text-6xl font-bold tracking-tight leading-[1.02]">Your class.<br /><span className="font-serif italic font-normal">Only</span> your class.</h2>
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
      <SectionLabel n="08">Privacy & security</SectionLabel>
      <h2 className="ds-reveal mt-8 text-4xl md:text-6xl font-bold tracking-tight">Trust is the <span className="font-serif italic font-normal text-electric">product.</span></h2>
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
      <div className="max-w-[1240px] mx-auto px-6 py-20 md:py-28">
        <SectionLabel n="09" dark>Questions</SectionLabel>
        <div className="mt-8 grid lg:grid-cols-[0.8fr_1.2fr] gap-12">
          <h2 className="ds-reveal text-4xl md:text-6xl font-bold tracking-tight">Asked often.<br /><span className="font-serif italic font-normal text-electric">Answered</span> plainly.</h2>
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
      </div>
    </section>
  );
}

function CtaFooter({ reduced }: { reduced: boolean }) {
  return (
    <>
      <section className="relative bg-electric overflow-hidden">
        <div className="absolute inset-0 opacity-25">
          <FieldCanvas pair={["+", "−"]} paused={false} reduced={reduced} light />
        </div>
        <div className="relative max-w-[1240px] mx-auto px-6 py-20 md:py-28 text-center ds-reveal">
          <p className="font-mono uppercase tracking-[0.16em] text-xs text-white/70">[10] {"// Start in minutes"}</p>
          <h2 className="mt-6 font-bold tracking-tight leading-[0.95] uppercase text-[13vw] sm:text-7xl xl:text-[96px]">
            Prove what<br /><span className="font-serif italic font-normal normal-case">you built.</span>
          </h2>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <Link href="/login" className="bg-white text-electric rounded-full px-8 py-4 min-h-[52px] inline-flex items-center font-medium hover:bg-ink hover:text-white transition-colors">Analyze my profile →</Link>
            <Link href="/login" className="border border-white/40 bg-electric/40 rounded-full px-8 py-4 min-h-[52px] inline-flex items-center hover:border-white transition-colors">I&apos;m a teacher</Link>
          </div>
        </div>
      </section>
      <footer className="max-w-[1240px] mx-auto px-6 pt-16 pb-4">
        <div className="grid md:grid-cols-[1.4fr_1fr_1fr_1fr] gap-10 pb-12 border-b border-white/10">
          <div>
            <p className="font-mono tracking-widest">{"// DEVSCOPE"}</p>
            <p className="mt-4 text-muted max-w-xs leading-relaxed">Evidence-backed developer analytics for students, teachers and colleges.</p>
          </div>
          {([
            ["Product", [["How it works", "#how"], ["Analyzer demo", "#analyzer"], ["For teachers", "#teachers"], ["FAQ", "#faq"]]],
            ["Students", [["Log in", "/login"], ["Get started", "/login"], ["Analyzer demo", "#analyzer"]]],
            ["Teachers", [["Create a class", "/login"], ["Log in", "/login"], ["Privacy", "#faq"]]],
          ] as [string, [string, string][]][]).map(([title, links]) => (
            <nav key={title} aria-label={title}>
              <p className="font-mono text-xs uppercase tracking-widest text-muted">{title}</p>
              <ul className="mt-4 space-y-2.5">
                {links.map(([label, href]) => (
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
      <ProgressRail reduced={reduced} />
      <Hero reduced={reduced} />
      <Signal />
      <Problem />
      <ClassMap />
      <HowItWorks reduced={reduced} />
      <Demo />
      <Outcomes />
      <Teacher />
      <Privacy />
      <Faq />
      <CtaFooter reduced={reduced} />
    </div>
  );
}
