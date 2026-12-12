import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TABLES, derive, mapRows } from "./league-data";
import { supabase } from "./supabase";

export function useLeagueData() {
  const [state, setState] = useState({ raw: null, loading: true, error: null });
  const timer = useRef(null);

  const load = useCallback(async () => {
    try {
      const responses = await Promise.all(TABLES.map(t => supabase.from(t).select("*")));
      const failed = responses.find(r => r.error);
      if (failed) throw failed.error;
      const raw = Object.fromEntries(TABLES.map((t, i) => [t, responses[i].data ?? []]));
      setState({ raw, loading: false, error: null });
    } catch (err) {
      setState(s => ({ ...s, loading: false, error: err.message ?? String(err) }));
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Realtime: any change in the schema reloads (debounced) on every device.
  useEffect(() => {
    const ch = supabase.channel("league-2027")
      .on("postgres_changes", { event: "*", schema: "public" }, () => {
        clearTimeout(timer.current);
        timer.current = setTimeout(load, 150);
      })
      .subscribe();
    return () => { clearTimeout(timer.current); supabase.removeChannel(ch); };
  }, [load]);

  const data = useMemo(() => (state.raw ? mapRows(state.raw) : null), [state.raw]);
  const derived = useMemo(() => (data ? derive(data) : null), [data]);
  return { data, derived, loading: state.loading, error: state.error, reload: load };
}
