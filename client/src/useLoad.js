import { useEffect, useState } from "react";

export default function useLoad(loader, key, { keepPrevious = false } = {}) {
  const [state, setState] = useState({ key: null, data: null, error: "" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    loader()
      .then((data) => {
        if (!cancelled) setState({ key, data, error: "" });
      })
      .catch((err) => {
        if (!cancelled) setState({ key, data: null, error: err.message });
      });

    return () => {
      cancelled = true;
    };
  }, [key, attempt]);

  return {
    data: keepPrevious || state.key === key ? state.data : null,
    error: state.key === key ? state.error : "",
    loading: state.key !== key,
    retry: () => setAttempt((count) => count + 1),
  };
}
