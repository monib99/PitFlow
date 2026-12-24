"use client";

/* Copies PitFlow's front page address, for passing on to someone who has been invited. */

import { Icon } from "./brand";
import { useToast } from "./ui";

export function CopyLink() {
  const toast = useToast();
  async function copy() {
    // the page we are on is one folder below the front page, wherever PitFlow is hosted
    const link = new URL("../", window.location.href.split(/[?#]/)[0]).href;
    try {
      await navigator.clipboard.writeText(link);
      toast("Link copied");
    } catch {
      toast(link);
    }
  }
  return (
    <div style={{ marginTop: 10 }}>
      <button type="button" className="btn sm" onClick={copy}>
        <Icon name="copy" size={14} /> Copy PitFlow link
      </button>
    </div>
  );
}
