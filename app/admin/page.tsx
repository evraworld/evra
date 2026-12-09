"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient, type Session } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

type Row = {
  id: number;
  created_at: string;
  role: "creator" | "brand";
  name: string | null;
  email: string;
  x_handle: string | null;
  ig_handle: string | null;
  approved: boolean;
};

const padNum = (n: number) => "#" + String(n).padStart(4, "0");
const btn = (bg: string, fg: string): React.CSSProperties => ({
  background: bg,
  color: fg,
  border: "1px solid #000",
  borderRadius: 999,
  padding: "6px 14px",
  cursor: "pointer",
  fontSize: 13,
});

export default function AdminPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [nextId, setNextId] = useState<number | null>(null);
  const [error, setError] = useState("");

  const api = useCallback(
    async (method: string, body?: object) => {
      const token = (await supabase.auth.getSession()).data.session?.access_token;
      const res = await fetch("/api/admin/waitlist", {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: body && JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Request failed.");
      return data;
    },
    []
  );

  const load = useCallback(async () => {
    try {
      const data = await api("GET");
      setRows(data.rows);
      setNextId(data.nextId);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }, [api]);

  // fires INITIAL_SESSION on mount, then on every sign in/out; setTimeout avoids the supabase-js auth-callback deadlock
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      setReady(true);
      if (s && (event === "INITIAL_SESSION" || event === "SIGNED_IN")) setTimeout(load, 0);
    });
    return () => data.subscription.unsubscribe();
  }, [load]);

  const act = async (method: string, body: object) => {
    try {
      await api(method, body);
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const signIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setError(error?.message ?? "");
  };

  const page: React.CSSProperties = {
    minHeight: "100vh",
    background: "#fff",
    color: "#000",
    padding: "40px 16px",
    fontFamily: "inherit",
  };

  if (!ready) return <main style={page} />;

  if (!session)
    return (
      <main style={{ ...page, display: "grid", placeItems: "center" }}>
        <form onSubmit={signIn} style={{ display: "grid", gap: 12, width: "100%", maxWidth: 320 }}>
          <h1 style={{ margin: 0 }}>EVRA admin</h1>
          <input type="email" placeholder="Email" aria-label="Email" value={email} onChange={(e) => setEmail(e.target.value)} required style={{ padding: 10 }} />
          <input type="password" placeholder="Password" aria-label="Password" value={password} onChange={(e) => setPassword(e.target.value)} required style={{ padding: 10 }} />
          <button type="submit" style={btn("#000", "#ead1fd")}>Sign in</button>
          {error && <p role="alert" style={{ color: "#7b2fe0", margin: 0 }}>{error}</p>}
        </form>
      </main>
    );

  return (
    <main style={page}>
      <div style={{ maxWidth: 1000, margin: "0 auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
          <h1 style={{ margin: 0 }}>Waitlist ({rows.length})</h1>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            {nextId !== null && (
              <span style={{ background: "#ead1fd", padding: "6px 14px", borderRadius: 999 }}>
                Next signup: <b>{padNum(nextId)}</b>
              </span>
            )}
            <button onClick={load} style={btn("#fff", "#000")}>Refresh</button>
            <button onClick={() => supabase.auth.signOut()} style={btn("#fff", "#000")}>Sign out</button>
          </div>
        </div>
        {error && <p role="alert" style={{ color: "#7b2fe0" }}>{error}</p>}
        <div style={{ overflowX: "auto", marginTop: 24 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
            <thead>
              <tr style={{ textAlign: "left", borderBottom: "2px solid #000" }}>
                {["#", "Joined", "Role", "Name", "Email", "X", "IG", "Status", ""].map((h) => (
                  <th key={h} style={{ padding: 8 }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} style={{ borderBottom: "1px solid #eee" }}>
                  <td style={{ padding: 8 }}>{padNum(r.id)}</td>
                  <td style={{ padding: 8 }}>{new Date(r.created_at).toLocaleString()}</td>
                  <td style={{ padding: 8 }}>{r.role}</td>
                  <td style={{ padding: 8 }}>{r.name}</td>
                  <td style={{ padding: 8 }}>{r.email}</td>
                  <td style={{ padding: 8 }}>{r.x_handle && `@${r.x_handle}`}</td>
                  <td style={{ padding: 8 }}>{r.ig_handle && `@${r.ig_handle}`}</td>
                  <td style={{ padding: 8, color: r.approved ? "#7b2fe0" : "#3d3d3d" }}>
                    {r.approved ? "Approved" : "Pending"}
                  </td>
                  <td style={{ padding: 8, whiteSpace: "nowrap", display: "flex", gap: 6 }}>
                    <button
                      onClick={() => act("PATCH", { id: r.id, approved: !r.approved })}
                      style={r.approved ? btn("#fff", "#000") : btn("#a259f7", "#fff")}
                    >
                      {r.approved ? "Unapprove" : "Approve"}
                    </button>
                    <button
                      onClick={() => confirm(`Remove ${r.email} from the waitlist?`) && act("DELETE", { id: r.id })}
                      style={btn("#fff", "#000")}
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </main>
  );
}
