"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { supabase, fetchAll, errorText } from "../lib/supabase";
import { summarize } from "../lib/calc";
import Auth from "./Auth";
import Onboarding, { CONSENTS } from "./Onboarding";

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);
const PUBLIC = ["/privacidad", "/terminos"];

export function Provider({ children }) {
  const path = usePathname();
  const [user, setUser] = useState(undefined);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [fx, setFx] = useState(null);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      setUser((old) => (old?.id === session?.user?.id && old !== undefined ? old : session?.user || null));
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const uid = user?.id;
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

  const items = useMemo(() => {
    if (!data) return [];
    const by = (rows) => {
      const m = new Map();
      for (const r of rows) m.has(r.account_id) ? m.get(r.account_id).push(r) : m.set(r.account_id, [r]);
      return m;
    };
    const t = by(data.txs), s = by(data.snaps), p = by(data.policies), as = by(data.assets);
    const names = new Map(data.institutions.map((i) => [i.id, i.name]));
    return data.accounts.map((account) => {
      const txs = t.get(account.id) || [], snaps = s.get(account.id) || [], policy = p.get(account.id)?.[0];
      return { account, institution: names.get(account.institution_id), txs, snaps, policy, ...summarize(account, txs, snaps, policy, as.get(account.id)) };
    });
  }, [data]);

  if (PUBLIC.includes(path)) return children;
  if (user === undefined) return <p className="center">Cargando…</p>;
  if (user === null) return <Auth />;
  if (path === "/nueva-clave") return children;
  if (!data || data.uid !== uid) {
    return error
      ? <div className="center"><p role="alert">{error}</p><button className="btn" onClick={reload}>Reintentar</button></div>
      : <p className="center">Cargando tus cuentas…</p>;
  }
  const accepted = CONSENTS.every((c) => data.consents.some((x) => x.document === c.document && x.version === c.version));
  if (!accepted || !data.profile?.onboarded_at) return <Onboarding needConsent={!accepted} profile={data.profile} onDone={reload} />;
  return <Ctx.Provider value={{ user, data, items, fx, reload, error }}>{children}</Ctx.Provider>;
}
