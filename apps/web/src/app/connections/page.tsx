"use client";
import { useCallback, useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { PageHeader, Card, StatusPill, inputCls, btnCls, ghostBtnCls } from "@/components/AppUI";
import { api, authUrl, ApiError, type ApiConnection, type SourceId } from "@/lib/api";
import { SOURCES, sourceMeta } from "@/lib/sources";

function ConnectionsInner() {
  const [connections, setConnections] = useState<ApiConnection[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busySource, setBusySource] = useState<SourceId | null>(null);

  const load = useCallback(async () => {
    const res = await api<{ connections: ApiConnection[] }>("/connections");
    setConnections(res.connections);
  }, []);
  useEffect(() => { load().catch((e) => setError(e instanceof ApiError ? e.message : "Could not load connections.")); }, [load]);

  const bySource = new Map(connections.map((c) => [c.source, c]));

  async function save(e: React.FormEvent<HTMLFormElement>, source: SourceId) {
    e.preventDefault(); setBusySource(source); setError(null); setNotice(null);
    const form = e.currentTarget;
    const data = new FormData(form);
    let username = String(data.get("username") ?? "").trim();
    if (source === "certificates") {
      const file = data.get("certificate") as File | null;
      username = file && file.name ? file.name : username;
    }
    try {
      await api("/connections", { method: "POST", body: JSON.stringify({ source, username }) });
      form.reset();
      setNotice(source === "certificates"
        ? "Certificate details saved. The file itself uploads once private storage (R2) is enabled in Phase 2 — keep the original file ready."
        : `${sourceMeta(source).label} saved as pending verification. Ownership is verified with a code in your public profile (Phase 2) — we never ask for your password.`);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save this connection.");
    } finally { setBusySource(null); }
  }

  async function disconnect(source: SourceId) {
    setBusySource(source); setError(null); setNotice(null);
    try {
      await api(`/connections?source=${source}`, { method: "DELETE" });
      setNotice(`${sourceMeta(source).label} disconnected. Its saved connection record was deleted.`);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not disconnect.");
    } finally { setBusySource(null); }
  }

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Connections" title="Connect your developer profiles"
        sub="GitHub and LinkedIn are required, plus LeetCode or HackerRank. DEVSCOPE never collects your passwords or logs in as you — public usernames and official OAuth only." />
      {error && <p role="alert" className="text-error text-sm">{error}</p>}
      {notice && <p role="status" className="text-success text-sm">{notice}</p>}

      <div className="grid md:grid-cols-2 gap-6">
        {SOURCES.map((s) => {
          const conn = bySource.get(s.id);
          const busy = busySource === s.id;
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
                <p className="text-sm mt-3">
                  Saved: <span className="font-mono">{conn.external_username}</span>
                  {conn.verification_status === "pending" && (
                    <span className="text-muted"> — pending verification (Phase 2 ownership check).</span>
                  )}
                </p>
              )}

              {s.id === "github" && (
                <p className="text-sm mt-4">
                  <a href={authUrl("github", "student")} className="underline underline-offset-4">
                    Sign in with GitHub (official OAuth) →
                  </a>
                  <span className="text-muted"> Or save your username below; repo analysis connects in Phase 2.</span>
                </p>
              )}
              {s.id === "linkedin" && (
                <p className="text-sm mt-4 text-muted">
                  Sign In with LinkedIn + profile PDF upload arrive in Phase 2.
                  Save your LinkedIn username below so setup can track it.
                </p>
              )}

              <form onSubmit={(e) => save(e, s.id)} className="flex gap-3 mt-4 flex-wrap">
                {s.id === "certificates" ? (
                  <>
                    <input name="certificate" type="file" accept=".pdf,.png,.jpg,.jpeg"
                      aria-label="Certificate file" className={`${inputCls} file:mr-3 file:bg-charcoal2 file:text-white file:border-0 file:rounded-full file:px-3 file:py-1`} />
                    <input name="username" placeholder="Or type certificate name" className={inputCls} />
                  </>
                ) : (
                  <input name="username" required placeholder={`${s.label} username`}
                    defaultValue={conn?.external_username ?? ""} className={inputCls} autoComplete="off" />
                )}
                <button disabled={busy} className={btnCls}>{busy ? "Saving…" : conn ? "Update" : "Save"}</button>
              </form>
              {s.id === "certificates" && (
                <p className="text-muted text-xs mt-2">
                  Honest note: private file storage (R2) is not enabled yet, so only the
                  certificate name is saved now. The file upload itself lands in Phase 2.
                </p>
              )}
              {conn && (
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
