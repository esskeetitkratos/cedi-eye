import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Runs an async function, tracks loading/error, optionally polls.
 * Background refreshes keep the last good data if they fail.
 */
export function useAsync(fn, deps = [], { interval, enabled = true } = {}) {
  const [state, setState] = useState({ data: undefined, error: null, loading: enabled });
  const [nonce, setNonce] = useState(0);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  useEffect(() => {
    if (!enabled) {
      setState({ data: undefined, error: null, loading: false });
      return undefined;
    }
    let alive = true;

    const run = async (isRefresh) => {
      if (!isRefresh) setState({ data: undefined, error: null, loading: true });
      try {
        const data = await fnRef.current();
        if (alive) setState({ data, error: null, loading: false });
      } catch (error) {
        if (!alive) return;
        setState((s) =>
          isRefresh && s.data !== undefined ? s : { data: undefined, error, loading: false },
        );
      }
    };

    run(false);
    const id = interval
      ? setInterval(() => {
          if (!document.hidden) run(true);
        }, interval)
      : null;
    return () => {
      alive = false;
      if (id) clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce, enabled, interval]);

  const retry = useCallback(() => setNonce((n) => n + 1), []);
  return { ...state, retry };
}
