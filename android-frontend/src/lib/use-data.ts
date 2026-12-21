import { useCallback, useEffect, useRef, useState } from 'react';

export function useData<T>(fetchData: () => Promise<T>, enabled = true) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(enabled);
  const sequence = useRef(0);
  const invalidate = useCallback(() => { sequence.current++; }, []);

  const reload = useCallback(async () => {
    const current = ++sequence.current;
    if (!enabled) return;
    setLoading(true);
    setError('');
    try {
      const response = await fetchData();
      if (current === sequence.current) setData(response);
    } catch (cause) {
      if (current === sequence.current) setError(cause instanceof Error ? cause.message : 'Coba kembali.');
    } finally {
      if (current === sequence.current) setLoading(false);
    }
  }, [enabled, fetchData]);

  useEffect(() => {
    const pending = setTimeout(reload, 0);
    return () => {
      clearTimeout(pending);
      invalidate();
    };
  }, [invalidate, reload]);

  return { data, setData, error, loading: enabled && loading, reload };
}
