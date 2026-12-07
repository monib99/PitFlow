"use client";

/*
  Reads ?id=… style options from the address bar without needing a Suspense
  boundary. Works in the real app and in the static preview build.
*/

import { useEffect, useState } from "react";

declare global {
  interface Window {
    __pfQuery?: string;
  }
}

function read(): URLSearchParams {
  if (typeof window === "undefined") return new URLSearchParams();
  return new URLSearchParams(window.__pfQuery ?? window.location.search);
}

/** Call after navigating so open pages pick up the new options. */
export function announceQuery() {
  setTimeout(() => window.dispatchEvent(new Event("pf-query")), 30);
}

export function useQuery(): URLSearchParams {
  const [q, setQ] = useState<URLSearchParams>(() => new URLSearchParams());
  useEffect(() => {
    const sync = () => setQ(read());
    sync();
    window.addEventListener("pf-query", sync);
    window.addEventListener("popstate", sync);
    return () => {
      window.removeEventListener("pf-query", sync);
      window.removeEventListener("popstate", sync);
    };
  }, []);
  return q;
}
