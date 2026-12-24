"use client";

/* Copies the private link that lets one invited person join their shop. */

import { Icon } from "./brand";
import { useToast } from "./ui";

export function CopyLink({ token, email }: { token: string; email: string }) {
  const toast = useToast();
  async function copy() {
    // the page we are on is one folder below the front page, wherever PitFlow is hosted
    const link = new URL(`../join/#${token}`, window.location.href.split(/[?#]/)[0]).href;
    try {
      await navigator.clipboard.writeText(link);
      toast(`Link for ${email} copied`);
    } catch {
      toast(link);
    }
  }
  return (
    <button type="button" className="btn sm" onClick={copy} aria-label={`Copy invite link for ${email}`}>
      <Icon name="copy" size={14} /> Copy link
    </button>
  );
}
