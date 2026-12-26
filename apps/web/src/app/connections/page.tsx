"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import AppShell, { useAppUser } from "@/components/AppShell";
import { PageHeader, Card, StatusPill, inputCls, btnCls, ghostBtnCls } from "@/components/AppUI";
import { api, ApiError, type ApiConnection, type SourceId } from "@/lib/api";
import { SOURCES, sourceMeta, parseProfileUsername, PROFILE_EDIT_URL } from "@/lib/sources";

const OAUTH_SOURCES: SourceId[] = ["github", "linkedin"];
const BIO_SOURCES: SourceId[] = ["leetcode", "hackerrank"];
const POLL_MS = 5000;
const POLL_TIMEOUT_MS = 2 * 60 * 1000;

function ConnectionsInner() {
  const user = useAppUser();
  const [connections, setConnections] = useState<ApiConnection[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busySource, setBusySource] = useState<SourceId | null>(null);
  const [pollingSource, setPollingSource] = useState<SourceId | null>(null);
  const [confirmedNames, setConfirmedNames] = useState<Record<string, boolean>>({});
  const pollDeadline = useRef(0);
  const pollingRef = useRef<SourceId | null>(null);

  const load = useCallback(async () => {
    const res = await api<{ connections: ApiConnection[] }>("/connections");
    setConnections(res.connections);
    return res.connections;
  }, []);

  useEffect(() => {
    load().catch((e) => setError(e instanceof ApiError ? e.message : "Could not load connections."));
    try { setConfirmedNames(JSON.parse(localStorage.getItem("devscope_name_confirmed") ?? "{}")); } catch { /* ignore */ }
    // Back from a one-click connect redirect?
    const params = new URLSearchParams(window.location.search);
    const connected = params.get("connected");
    const connectError = params.get("connect_error");
    if (connected) {
      setNotice(params.get("sync") === "failed"
        ? `${sourceMeta(connected as SourceId).label} connected and verified. First sync did not finish — press Sync now.`
        : `${sourceMeta(connected as SourceId).label} connected and verified. Open the Analyzer to see your data.`);
      history.replaceState(null, "", window.location.pathname);
    } else if (connectError) {
      setError("Connect did not finish. Please try again.");
      history.replaceState(null, "", window.location.pathname);
    }
  }, [load]);

  const bySource = new Map(connections.map((c) => [c.source, c]));

  async function sync(source: SourceId, quiet = false) {
    setBusySource(source); if (!quiet) { setError(null); setNotice(null); }
    try {
      const res = await api<{ lastSyncedAt: string }>(`/connections/${source}/sync`, { method: "POST", body: "{}" });
      setNotice(`${sourceMeta(source).label} synced at ${new Date(res.lastSyncedAt).toLocaleString()}. Open the Analyzer to see real stats.`);
      await load();
      return true;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Sync failed. Previous data is kept.");
      await load().catch(() => {});
      return false;
    } finally { setBusySource(null); }
  }

  const stopPolling = useCallback(() => { pollingRef.current = null; setPollingSource(null); }, []);

  const checkVerify = useCallback(async (source: SourceId): Promise<boolean> => {
    try {
      const res = await api<{ verified: boolean; message: string }>(`/connections/${source}/verify`, { method: "POST", body: "{}" });
      if (res.verified) {
        stopPolling();
        setNotice(`${sourceMeta(source).label} verified. Syncing your data now…`);
        await load();
        await sync(source, true);
        return true;
      }
    } catch { /* profile may not be updated yet; keep polling quietly */ }
    return false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load, stopPolling]);

  // Auto-verify polling: every 5s for ~2 minutes, plus whenever the
  // student returns to this tab (window focus).
  useEffect(() => {
    if (!pollingSource) return;
    const tick = async () => {
      if (pollingRef.current !== pollingSource) return;
      if (Date.now() > pollDeadline.current) {
        stopPolling();
        setNotice(`Still waiting for the code on your ${sourceMeta(pollingSource).label} bio. Add the code, save there, then press "Check again".`);
        await load().catch(() => {});
        return;
      }
      await checkVerify(pollingSource);
    };
    const interval = setInterval(tick, POLL_MS);
    const onFocus = () => { void tick(); };
    window.addEventListener("focus", onFocus);
    return () => { clearInterval(interval); window.removeEventListener("focus", onFocus); };
  }, [pollingSource, checkVerify, load, stopPolling]);

  function startPolling(source: SourceId) {
    pollingRef.current = source;
    pollDeadline.current = Date.now() + POLL_TIMEOUT_MS;
    setPollingSource(source);
  }

  /** GitHub / LinkedIn: true one-click OAuth connect. */
  async function oauthConnect(source: SourceId) {
    setBusySource(source); setError(null); setNotice(null);
    try {
      const res = await api<{ url: string }>(`/connections/${source}/start`);
      window.location.href = res.url;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not start connect.");
      setBusySource(null);
    }
  }

  /** LeetCode / HackerRank: save -> copy code -> open profile settings ->
   *  auto-verify polling -> auto-sync. (They offer no OAuth connect.) */
  async function bioConnect(e: React.FormEvent<HTMLFormElement>, source: SourceId) {
    e.preventDefault(); setError(null); setNotice(null);
    const form = e.currentTarget;
    const raw = String(new FormData(form).get("username") ?? "").trim();
    const username = parseProfileUsername(source, raw);
    if (!username) { setError(`Paste your ${sourceMeta(source).label} profile link or username.`); return; }
    // Open the tab synchronously so popup blockers allow it.
    const tab = window.open("about:blank", "_blank");
    setBusySource(source);
    try {
      const res = await api<{ connection: ApiConnection }>("/connections", {
        method: "POST", body: JSON.stringify({ source, username }),
      });
      const code = res.connection.bio_code;
      if (code) await navigator.clipboard?.writeText(code).catch(() => {});
      if (tab) tab.location.href = PROFILE_EDIT_URL[source] ?? "about:blank";
      setNotice(`Code ${code ?? ""} copied. Paste it in your ${sourceMeta(source).label} bio/about, save there, then come back — we check automatically and sync for you.`);
      await load();
      startPolling(source);
    } catch (err) {
      tab?.close();
      setError(err instanceof ApiError ? err.message : "Could not save this connection.");
    } finally { setBusySource(null); }
  }

  async function manualSave(e: React.FormEvent<HTMLFormElement>, source: SourceId) {
    e.preventDefault(); setBusySource(source); setError(null); setNotice(null);
    const form = e.currentTarget;
    const data = new FormData(form);
    let username = String(data.get("username") ?? "").trim();
    if (source === "certificates") {
      const file = data.get("certificate") as File | null;
      username = file && file.name ? file.name : username;
    } else {
      username = parseProfileUsername(source, username);
    }
    try {
      await api("/connections", { method: "POST", body: JSON.stringify({ source, username }) });
      form.reset();
      setNotice(source === "certificates"
        ? "Certificate details saved. The file itself uploads once private storage (R2) is enabled — keep the original file ready."
        : `${sourceMeta(source).label} saved as ${username}. Use the big Connect button above to verify it is really yours.`);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save this connection.");
    } finally { setBusySource(null); }
  }

  async function linkedinPdf(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusySource("linkedin"); setError(null); setNotice(null);
    const form = e.currentTarget;
    const file = new FormData(form).get("pdf") as File | null;
    if (!file || !file.name) { setError("Choose your LinkedIn profile PDF first."); setBusySource(null); return; }
    try {
      // Metadata only for now — the file itself is not uploaded (R2 pending).
      await api("/connections/linkedin/pdf-metadata", {
        method: "POST",
        body: JSON.stringify({ filename: file.name, size: file.size, contentType: file.type }),
      });
      form.reset();
      setNotice("LinkedIn PDF details saved. Honest note: the file itself is not uploaded yet (private storage R2 pending) — keep it ready; reading it lands in Phase 2b.");
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save PDF details.");
    } finally { setBusySource(null); }
  }

  async function disconnect(source: SourceId) {
    setBusySource(source); setError(null); setNotice(null);
    if (pollingRef.current === source) stopPolling();
    try {
      await api(`/connections?source=${source}`, { method: "DELETE" });
      setNotice(`${sourceMeta(source).label} disconnected. Its saved connection and data were deleted.`);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not disconnect.");
    } finally { setBusySource(null); }
  }

  function confirmName(conn: ApiConnection) {
    const next = { ...confirmedNames, [`${conn.source}:${conn.external_username}`]: true };
    setConfirmedNames(next);
    localStorage.setItem("devscope_name_confirmed", JSON.stringify(next));
  }

  return (
    <div className="space-y-6">
      <PageHeader index="05" eyebrow="Connections" title="Connect your developer profiles"
        sub="One click for GitHub and LinkedIn. LeetCode and HackerRank take 30 seconds with a code. Different email on each platform? No problem — everything links to your DEVSCOPE account. We never ask for your passwords." />
      {error && <p role="alert" className="text-error text-sm">{error}</p>}
      {notice && <p role="status" className="text-success text-sm">{notice}</p>}

      <div className="grid md:grid-cols-2 gap-6">
        {SOURCES.map((s) => {
          const conn = bySource.get(s.id);
          const busy = busySource === s.id;
          const verified = conn?.verification_status === "verified";
          const isOAuth = OAUTH_SOURCES.includes(s.id);
          const isBio = BIO_SOURCES.includes(s.id);
          const showMismatch = conn?.name_mismatch && !confirmedNames[`${s.id}:${conn.external_username}`];
          return (
            <Card key={s.id}>
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <h2 className="font-bold">
                  <span className="font-mono text-muted mr-2">{s.marker}</span>
                  {s.label}
                  {s.required && <span className="text-muted text-sm font-normal"> · required</span>}
                </h2>
                <StatusPill connection={conn} />
              </div>
              <p className="text-muted text-sm mt-2">{s.blurb}</p>

              {conn && (
                <div className="text-sm mt-3 space-y-2">
                  <p>
                    Connected:{" "}
                    <span className="font-medium">{conn.display_name ?? conn.external_username}</span>
                    {conn.display_name && conn.external_username && conn.display_name !== conn.external_username && (
                      <span className="text-muted font-mono"> · {conn.external_username}</span>
                    )}
                  </p>
                  {conn.last_success_at && <p className="text-muted">Last synced: {new Date(conn.last_success_at).toLocaleString()}</p>}
                  {conn.last_error && <p className="text-error">Last sync error: {conn.last_error} (previous data kept)</p>}
                  {showMismatch && (
                    <div className="bg-ink border border-warning/40 rounded-control p-4">
                      <p>
                        This {s.label} name ({conn.display_name}) looks different from your
                        DEVSCOPE name ({user?.displayName}). Different email is fine — just
                        confirm this account is really yours.
                      </p>
                      <button type="button" className={`${ghostBtnCls} mt-3`} onClick={() => confirmName(conn)}>
                        Yes, this is me
                      </button>
                    </div>
                  )}
                </div>
              )}

              {isOAuth && (
                <div className="mt-5">
                  <button onClick={() => oauthConnect(s.id)} disabled={busy}
                    className={`${btnCls} w-full text-base py-3`}>
                    {busy ? "Opening…" : verified ? `Reconnect ${s.label}` : `Connect ${s.label}`}
                  </button>
                  <p className="text-muted text-xs mt-2">
                    You log in on {s.label}&apos;s own page and come back verified. DEVSCOPE never sees your password.
                  </p>
                  {s.id === "linkedin" && (
                    <p className="text-muted text-xs mt-1">
                      If connect says &ldquo;not set up yet&rdquo;, the admin still needs to create the LinkedIn app (README steps).
                    </p>
                  )}
                </div>
              )}

              {isBio && (
                <div className="mt-5">
                  <ol className="text-sm text-muted space-y-1 list-decimal list-inside">
                    <li>Paste your {s.label} profile link (or username).</li>
                    <li>Press Connect — we copy a code and open your {s.label} profile settings.</li>
                    <li>Paste the code in your bio/about, save, come back. We verify and sync automatically.</li>
                  </ol>
                  <form onSubmit={(e) => bioConnect(e, s.id)} className="flex gap-3 mt-4 flex-wrap">
                    <input name="username" required autoComplete="off"
                      placeholder={`${s.label} profile link or username`}
                      defaultValue={conn?.external_username ?? ""} className={inputCls} />
                    <button disabled={busy} className={`${btnCls} text-base`}>
                      {busy ? "Connecting…" : verified ? "Reconnect" : `Connect ${s.label}`}
                    </button>
                  </form>
                  {pollingSource === s.id && (
                    <p role="status" className="text-sm mt-3">
                      Waiting for the code in your bio… checking every few seconds.{" "}
                      <button type="button" className="underline underline-offset-4"
                        onClick={() => { pollDeadline.current = Date.now() + POLL_TIMEOUT_MS; void checkVerify(s.id); }}>
                        Check now
                      </button>
                    </p>
                  )}
                  {conn?.bio_code && !verified && pollingSource !== s.id && (
                    <div className="bg-ink border border-white/10 rounded-control p-4 mt-4 text-sm">
                      <p className="text-muted">Your code — add it to your public {s.label} bio/about, save there, then check:</p>
                      <p className="flex items-center gap-3 mt-2 flex-wrap">
                        <code className="font-mono text-base">{conn.bio_code}</code>
                        <button type="button" className={ghostBtnCls}
                          onClick={() => navigator.clipboard?.writeText(conn.bio_code!).then(() => setNotice("Code copied."))}>
                          Copy code
                        </button>
                        <button type="button" className={ghostBtnCls}
                          onClick={() => { startPolling(s.id); void checkVerify(s.id); }}>
                          Check again
                        </button>
                      </p>
                    </div>
                  )}
                </div>
              )}

              {s.id === "linkedin" && (
                <form onSubmit={linkedinPdf} className="mt-5">
                  <p className="text-sm font-medium">LinkedIn profile PDF</p>
                  <p className="text-muted text-xs mt-1">
                    On LinkedIn: your profile → More → Save to PDF. Add it here for richer
                    analysis. For now only the file details are saved (private storage
                    pending) — keep the file ready.
                  </p>
                  {conn?.pdf_metadata && (
                    <p className="text-sm mt-2">
                      Saved: <span className="font-mono">{conn.pdf_metadata.filename}</span>
                      {conn.pdf_metadata.recordedAt && (
                        <span className="text-muted"> · {new Date(conn.pdf_metadata.recordedAt).toLocaleString()}</span>
                      )}
                    </p>
                  )}
                  <div className="flex gap-3 mt-3 flex-wrap">
                    <input name="pdf" type="file" accept=".pdf,application/pdf" aria-label="LinkedIn profile PDF"
                      className={`${inputCls} file:mr-3 file:bg-charcoal2 file:text-white file:border-0 file:rounded-full file:px-3 file:py-1`} />
                    <button disabled={busy} className={ghostBtnCls}>Save PDF details</button>
                  </div>
                </form>
              )}

              {s.id === "certificates" && (
                <>
                  <form onSubmit={(e) => manualSave(e, s.id)} className="flex gap-3 mt-4 flex-wrap">
                    <input name="certificate" type="file" accept=".pdf,.png,.jpg,.jpeg"
                      aria-label="Certificate file" className={`${inputCls} file:mr-3 file:bg-charcoal2 file:text-white file:border-0 file:rounded-full file:px-3 file:py-1`} />
                    <input name="username" placeholder="Or type certificate name" className={inputCls} />
                    <button disabled={busy} className={btnCls}>{busy ? "Saving…" : conn ? "Update" : "Save"}</button>
                  </form>
                  <p className="text-muted text-xs mt-2">
                    Honest note: private file storage (R2) is not enabled yet, so only the
                    certificate name is saved now. The file upload itself lands later.
                  </p>
                </>
              )}

              {isOAuth && (
                <details className="mt-4">
                  <summary className="text-sm text-muted cursor-pointer">
                    Or save {s.id === "github" ? "username" : "profile link"} manually
                  </summary>
                  <form onSubmit={(e) => manualSave(e, s.id)} className="flex gap-3 mt-3 flex-wrap">
                    <input name="username" required autoComplete="off"
                      placeholder={s.id === "github" ? "GitHub username or profile link" : "LinkedIn profile link or username"}
                      defaultValue={conn && !verified ? conn.external_username ?? "" : ""} className={inputCls} />
                    <button disabled={busy} className={ghostBtnCls}>{conn ? "Update" : "Save"}</button>
                  </form>
                  {s.id === "github" && (
                    <p className="text-muted text-xs mt-2">
                      Manual save + Sync reads public repos, but only one-click Connect proves the account is yours.
                    </p>
                  )}
                </details>
              )}

              {conn && ["github", "leetcode", "hackerrank"].includes(s.id) && (
                <div className="flex gap-3 mt-4 flex-wrap">
                  <button onClick={() => sync(s.id)} disabled={busy} className={ghostBtnCls}>
                    {busy ? "Working…" : "Sync now"}
                  </button>
                  <button onClick={() => disconnect(s.id)} disabled={busy} className={ghostBtnCls}>
                    Disconnect
                  </button>
                </div>
              )}
              {conn && !["github", "leetcode", "hackerrank"].includes(s.id) && (
                <button onClick={() => disconnect(s.id)} disabled={busy} className={`${ghostBtnCls} mt-4`}>
                  Disconnect {s.label}
                </button>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}

export default function ConnectionsPage() {
  return (
    <AppShell role="student">
      <ConnectionsInner />
    </AppShell>
  );
}
