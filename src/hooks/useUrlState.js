import { useCallback, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * Filter state that lives in the URL (spec §22: "Preserve filters in the URL where
 * practical").
 *
 * Why it matters beyond convenience: support work is collaborative. Someone filters the
 * audit log down to one organisation and a date range, finds the problem, and needs to
 * hand that view to a colleague. With state only in React, the link is just the page and
 * the second person has to be told which nine controls to set.
 *
 * Behaviour that keeps the URL readable:
 *   • a value equal to its default is REMOVED from the query string, so the common view
 *     has a clean URL and only deliberate choices appear in it
 *   • updates use replace, not push, so typing in a search box does not bury the back
 *     button under one history entry per keystroke
 *
 * @param {Record<string, string|number>} defaults - keys to track, with their default values.
 * @returns {[Record<string,string>, (patch: object) => void]}
 */
export const useUrlState = (defaults) => {
  const [params, setParams] = useSearchParams();
  const pending = useRef({});

  // Defaults are almost always an inline object literal, so depending on it directly
  // would rebuild this every render. The serialised form is stable across renders.
  const defaultsKey = JSON.stringify(defaults);

  const state = useMemo(() => {
    const parsed = JSON.parse(defaultsKey);
    const out = {};
    for (const [k, fallback] of Object.entries(parsed)) {
      const raw = params.get(k);
      out[k] = raw === null ? fallback : raw;
    }
    return out;
  }, [params, defaultsKey]);

  const setState = useCallback((patch) => {
    const parsed = JSON.parse(defaultsKey);
    // Two calls in the same tick would otherwise clobber each other: react-router does
    // not thread the result of one functional update into the next, so the second call
    // starts from the pre-update params and drops the first change. Accumulating the
    // patches and applying them together makes the hook safe for any caller, rather
    // than leaving every call site to remember to batch by hand.
    pending.current = { ...pending.current, ...patch };
    const merged = pending.current;

    setParams((prev) => {
      const next = new URLSearchParams(prev);
      for (const [k, v] of Object.entries(merged)) {
        const isDefault = String(v ?? '') === String(parsed[k] ?? '');
        if (v === undefined || v === null || v === '' || isDefault) next.delete(k);
        else next.set(k, String(v));
      }
      return next;
    }, { replace: true });

    // Released after the tick, so the next user interaction starts from the URL again
    // rather than replaying stale intent.
    queueMicrotask(() => { pending.current = {}; });
  }, [setParams, defaultsKey]);

  return [state, setState];
};

export default useUrlState;
