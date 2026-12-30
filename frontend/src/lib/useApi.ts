import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api";

/** Loads a path; `null` waits. Keeps the previous data while reloading. */
export function useApi<T = any>(path: string | null) {
  const [state, setState] = useState<{ data: T | null; error: string; loading: boolean }>({ data: null, error: "", loading: Boolean(path) });
  const latest = useRef(0);
  const reload = useCallback(async () => {
    if (!path) return;
    const mine = ++latest.current;
    setState((s) => ({ ...s, loading: true, error: "" }));
    try {
      const data = await api.get<T>(path);
      if (mine === latest.current) setState({ data, error: "", loading: false });
    } catch (err: any) {
      if (mine === latest.current) setState((s) => ({ ...s, error: err.message, loading: false }));
    }
  }, [path]);
  useEffect(() => {
    setState((s) => ({ ...s, data: null, loading: Boolean(path) }));
    reload();
    return () => {
      latest.current++;
    };
  }, [reload, path]);
  const setData = useCallback((data: T) => setState({ data, error: "", loading: false }), []);
  return { ...state, reload, setData };
}
