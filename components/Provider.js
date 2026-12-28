"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { supabase, fetchAll, errorText } from "../lib/supabase";
import { lastActive, leave, markActive } from "../lib/leave";
import { WARN, timeLeft } from "../lib/session";
import { summarize } from "../lib/calc";
import { merge, slot } from "../lib/quotes";
import { color } from "../lib/ui";
import Auth from "./Auth";
import Icon from "./Icon";
import Quiz from "./Quiz";
import Sheet from "./Sheet";
import Welcome, { CONSENTS } from "./Welcome";

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);
const PUBLIC = ["/privacidad", "/terminos"];

export async function getQuotes(query) {
  const { data } = await supabase.auth.getSession();
  if (!data.session) return null;
  const r = await fetch("/api/quotes?" + query, { headers: { authorization: `Bearer ${data.session.access_token}` } }).catch(() => null);
  return r?.ok ? r.json() : null;
}

export function Provider({ children }) {
  const path = usePathname();
  const [user, setUser] = useState(undefined);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [fx, setFx] = useState(null);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      // Al volver despues de 20 minutos no se muestra nada: se cierra primero. Fuera del aviso, como pide Supabase.
      if (session && timeLeft(lastActive(), session.user.last_sign_in_at) <= 0) return void setTimeout(() => leave(true), 0);
      setUser((old) => (old?.id === session?.user?.id && old !== undefined ? old : session?.user || null));
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const uid = user?.id;
  // Cierre por inactividad. La hora se comparte entre pestanas.
  const [left, setLeft] = useState(null);
  const since = user?.last_sign_in_at;
  useEffect(() => {
    if (!uid) return setLeft(null);
    markActive();
    let last = Date.now(), done = false;
    const check = () => {
      if (done) return;
      const ms = timeLeft(lastActive() || last, since);
      if (ms <= 0) { done = true; leave(true); } else setLeft(ms <= WARN ? Math.ceil(ms / 1000) : null);
    };
    const touch = () => { if (!done && timeLeft(lastActive() || last, since) > WARN && Date.now() - last > 5000) { last = Date.now(); markActive(); } };
    const events = ["pointerdown", "pointermove", "keydown", "scroll", "touchstart"];
    events.forEach((e) => window.addEventListener(e, touch, { passive: true, capture: true }));
    document.addEventListener("visibilitychange", check);
    const t = setInterval(check, 1000);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", check); events.forEach((e) => window.removeEventListener(e, touch, { capture: true })); };
  }, [uid, since]);
  const reload = useCallback(async () => {
    if (!uid) return;
    try {
      const [profile, consents, institutions, accounts, assets, txs, snaps, policies] = await Promise.all([
        fetchAll("profiles", ["user_id"]), fetchAll("consents", ["id"]), fetchAll("institutions", ["name", "id"]),
        fetchAll("accounts", ["created_at", "id"]), fetchAll("assets", ["created_at", "id"]), fetchAll("transactions", ["created_at", "id"]),
        fetchAll("balance_snapshots", ["created_at", "id"]), fetchAll("insurance_policies", ["created_at", "id"]),
      ]);
      setData({ uid, profile: profile[0] || null, consents, institutions, accounts, assets, txs, snaps, policies });
      setError("");
    } catch (e) { setError(errorText(e)); }
  }, [uid]);

  useEffect(() => {
    setData(null);
    if (!uid) return;
    reload();
    fetch("/api/fx").then((r) => (r.ok ? r.json() : null)).then((d) => setFx(d?.usdmxn || null)).catch(() => setFx(null));
  }, [uid, reload]);

  // Precios: al abrir y al cambiar cada periodo de 20 minutos, solo con la app a la vista.
  const [quotes, setQuotes] = useState({ us: {}, cripto: {}, at: null });
  const want = useMemo(() => {
    const pick = (m) => [...new Set((data?.assets || []).filter((a) => a.market === m).map((a) => a.name))].sort().join(",");
    return new URLSearchParams({ us: pick("us"), cripto: pick("cripto") }).toString();
  }, [data]);
  useEffect(() => {
    if (!uid || want === "us=&cripto=") return;
    let stop = false, seen = null;
    const load = async () => {
      if (document.visibilityState !== "visible" || seen === slot()) return;
      seen = slot();
      const q = await getQuotes(want);
      if (stop) return;
      if (q) setQuotes((old) => merge(old, q)); else seen = null;
    };
    load();
    const t = setInterval(load, 60_000);
    document.addEventListener("visibilitychange", load);
    return () => { stop = true; clearInterval(t); document.removeEventListener("visibilitychange", load); };
  }, [uid, want]);

  // La UDI solo le sirve a quien tiene seguros o plan de retiro, que suelen estar en UDIS.
  const [udi, setUdi] = useState(null);
  const needsUdi = !!data?.accounts.some((a) => a.kind === "seguro" || a.kind === "ppr");
  useEffect(() => {
    if (!needsUdi) return setUdi(null);
    let stop = false;
    fetch("/api/udi").then((r) => (r.ok ? r.json() : null)).then((d) => { if (!stop) setUdi(d?.udi || null); }).catch(() => {});
    return () => { stop = true; };
  }, [needsUdi]);

  // Aviso breve de lo que se guardo
  const [toast, setToast] = useState("");
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(""), 5000); return () => clearTimeout(t); }, [toast]);

  const items = useMemo(() => {
    if (!data) return [];
    const by = (rows) => {
      const m = new Map();
      for (const r of rows) m.has(r.account_id) ? m.get(r.account_id).push(r) : m.set(r.account_id, [r]);
      return m;
    };
    const t = by(data.txs), s = by(data.snaps), p = by(data.policies), as = by(data.assets);
    const names = new Map(data.institutions.map((i) => [i.id, i.name]));
    const priced = (a) => {
      const q = quotes[a.market]?.[a.name];
      const rate = a.currency === "MXN" ? fx : 1;
      return q?.price > 0 && rate ? { ...a, unit: q.price * rate, change: q.change } : a;
    };
    return data.accounts.map((account, i) => {
      const txs = t.get(account.id) || [], snaps = s.get(account.id) || [], policy = p.get(account.id)?.[0];
      return { account, color: color(i), institution: names.get(account.institution_id), txs, snaps, policy, ...summarize(account, txs, snaps, policy, (as.get(account.id) || []).map((a) => priced(a)), fx) };
    });
  }, [data, quotes, fx]);

  if (PUBLIC.includes(path)) return children;
  if (user === undefined) return <p className="center">Cargando…</p>;
  if (user === null) return <Auth />;
  if (path === "/nueva-clave") return children;
  if (!data || data.uid !== uid) {
    return error
      ? <div className="center"><p role="alert">{error}</p><button className="btn primary" onClick={reload}>Reintentar</button></div>
      : <p className="center">Cargando tus cuentas…</p>;
  }
  const accepted = CONSENTS.every((c) => data.consents.some((x) => x.document === c.document && x.version === c.version));
  if (!accepted || !data.profile) return <Welcome userId={uid} profile={data.profile} onDone={reload} />;
  if (!data.profile.profiled_at) return <Quiz userId={uid} onDone={reload} />;
  return <Ctx.Provider value={{ user, data, items, fx, udi, reload, error, setToast, pricesAt: quotes.at }}>{children}{left !== null && <Sheet title="¿Sigues ahí?" onClose={() => { markActive(); setLeft(null); }}><div className="stack"><p style={{ textAlign: "center" }} role="timer">Por seguridad, cerraremos tu sesión en {left} {left === 1 ? "segundo" : "segundos"}.</p><button className="btn primary" onClick={() => { markActive(); setLeft(null); }}>Seguir aquí</button><button className="btn" onClick={() => leave()}>Salir</button></div></Sheet>}{toast && <p className="toast" role="status"><Icon n="check" />{toast}</p>}</Ctx.Provider>;
}
