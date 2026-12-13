import { useEffect, useState } from "react";

export type QueryState<T> =
  { status: "loading" } | { status: "ok"; data: T } | { status: "error"; error: string };

/**
 * Runs an async loader whenever `deps` change. While reloading it keeps showing
 * the previous result (no flicker after an edit) and ignores results that arrive
 * after a newer request started (prevents flicker when clicking quickly).
 */
export function useQuery<T>(loader: () => Promise<T>, deps: readonly unknown[]): QueryState<T> {
  const [state, setState] = useState<QueryState<T>>({ status: "loading" });
  useEffect(() => {
    let cancelled = false;
    loader().then(
      (data) => {
        if (!cancelled) setState({ status: "ok", data });
      },
      (error: unknown) => {
        if (!cancelled) setState({ status: "error", error: String(error) });
      },
    );
    return () => {
      cancelled = true;
    };
    // The caller controls when to reload through `deps`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return state;
}
