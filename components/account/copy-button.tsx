"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { copyText } from "@/lib/clipboard";

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      aria-label={label}
      onClick={async () => {
        if (await copyText(text)) {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }
      }}
      className="pressable rounded-md p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground"
    >
      {copied ? <Check className="animate-pop size-4 text-emerald-600" /> : <Copy className="size-4" />}
    </button>
  );
}
