"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function CopyCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(code);
          setCopied(true);
          setTimeout(() => setCopied(false), 1400);
        } catch {
          /* clipboard unavailable: nothing to do */
        }
      }}
      className="code inline-flex items-center gap-1.5 rounded-md bg-surface-2 px-2 py-1 text-[13px] text-fg transition-colors hover:bg-line"
      aria-label={`Copiază codul ${code}`}
    >
      {code}
      {copied ? <Check className="size-3.5 text-primary" /> : <Copy className="size-3.5 text-muted-foreground" />}
    </button>
  );
}
