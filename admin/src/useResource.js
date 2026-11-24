import { useCallback, useEffect, useState } from 'react';

// Charge une donnée avec `loader` (à mémoriser avec useCallback), la recharge à la demande
// et, si refreshMs est donné, à intervalle régulier. Recharge aussi quand `loader` change (ex. filtre).
export function useResource(loader, { refreshMs } = {}) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  const reload = useCallback(async () => {
    try {
      setData(await loader());
      setError(null);
    } catch (err) {
      setError(err);
    }
  }, [loader]);

  useEffect(() => {
    let alive = true;
    const run = () =>
      loader().then(
        (d) => alive && (setData(d), setError(null)),
        (e) => alive && setError(e)
      );
    run();
    const timer = refreshMs ? setInterval(run, refreshMs) : null;
    return () => {
      alive = false;
      if (timer) clearInterval(timer);
    };
  }, [loader, refreshMs]);

  return { data, error, reload };
}
