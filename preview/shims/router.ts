/* Tiny hash router used only by the click-through preview build (no Next.js server needed). */
import { useEffect, useState } from "react";

export function currentPath(): string {
  const h = window.location.hash.replace(/^#/, "");
  return h ? "/" + h : "/";
}

export function navigate(href: string) {
  const [path, qs] = href.split("?");
  window.__pfQuery = qs ? "?" + qs : "";
  const name = path.replace(/^\//, "");
  if (window.location.hash.replace(/^#/, "") === name) {
    window.dispatchEvent(new Event("pf-query"));
  } else if (name) {
    window.location.hash = name;
  } else {
    history.pushState(null, "", window.location.pathname + window.location.search);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  }
  window.scrollTo({ top: 0 });
}

export function usePath(): string {
  const [p, setP] = useState(currentPath);
  useEffect(() => {
    const on = () => setP(currentPath());
    window.addEventListener("hashchange", on);
    window.addEventListener("popstate", on);
    return () => {
      window.removeEventListener("hashchange", on);
      window.removeEventListener("popstate", on);
    };
  }, []);
  return p;
}
