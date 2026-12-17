"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, Copy, ExternalLink, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, Section, ToggleRow } from "@/components/admin/form";
import { saveOnlinePayments } from "@/app/admin/shop-actions";
import { copyText } from "@/lib/clipboard";
import { isRazorpayKeyId } from "@/lib/upi";

type Props = { enabled: boolean; keyId: string; hasSecret: boolean; hasWebhookSecret: boolean; webhookUrl: string };

export function OnlinePayments({ enabled: initialEnabled, keyId: initialKeyId, hasSecret, hasWebhookSecret, webhookUrl }: Props) {
  const router = useRouter();
  const [enabled, setEnabled] = useState(initialEnabled);
  const [keyId, setKeyId] = useState(initialKeyId);
  const [secret, setSecret] = useState("");
  const [webhookSecret, setWebhookSecret] = useState("");
  const [busy, setBusy] = useState(false);
  const dirty = enabled !== initialEnabled || keyId !== initialKeyId || secret !== "" || webhookSecret !== "";
  const live = initialEnabled && hasSecret;

  async function save() {
    setBusy(true);
    const res = await saveOnlinePayments({ enabled, keyId, keySecret: secret, webhookSecret });
    setBusy(false);
    if (!res.ok) return void toast.error(res.error);
    setSecret("");
    setWebhookSecret("");
    toast.success(enabled ? "Online payments are on. Customers can pay by UPI, QR or card." : "Online payments saved");
    router.refresh();
  }

  return (
    <Section
      title="Online payments (automatic)"
      description="Customers pay by UPI, QR, card or netbanking on their order page and the order is confirmed automatically. Uses Razorpay: no setup fee, about 2% per payment (deducted by Razorpay)."
      className="mt-4"
    >
      {live && (
        <p className="flex items-center gap-2 rounded-lg bg-emerald-50 p-2.5 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="size-4 shrink-0" /> Online payments are live{initialKeyId.startsWith("rzp_test_") ? " in test mode (no real money)" : ""}.
        </p>
      )}
      <ToggleRow
        label="Accept online payments"
        description="Shows a “Pay online” button on unpaid orders once the final total is set."
        checked={enabled}
        onCheckedChange={setEnabled}
      />
      <div className="grid gap-3 md:grid-cols-2">
        <Field
          label="Razorpay Key ID"
          htmlFor="rzp-key"
          hint={keyId && !isRazorpayKeyId(keyId) ? "Should start with rzp_live_ or rzp_test_" : "Razorpay dashboard → Account & Settings → API Keys"}
        >
          <Input id="rzp-key" value={keyId} onChange={(e) => setKeyId(e.target.value.trim())} placeholder="rzp_live_..." className="font-mono" autoComplete="off" />
        </Field>
        <Field label="Key Secret" htmlFor="rzp-secret" hint={hasSecret ? "Saved. Leave empty to keep it." : "Shown once when you generate the key"}>
          <Input
            id="rzp-secret"
            type="password"
            value={secret}
            onChange={(e) => setSecret(e.target.value.trim())}
            placeholder={hasSecret ? "••••••••••••" : "Paste the Key Secret"}
            className="font-mono"
            autoComplete="new-password"
          />
        </Field>
      </div>
      <div className="space-y-2 rounded-xl bg-muted/60 p-3">
        <p className="text-sm font-medium">Webhook (recommended)</p>
        <p className="text-xs text-muted-foreground">
          Confirms payments even if the customer closes the page right after paying. In Razorpay → Webhooks, add this URL, pick the events
          <b> payment.captured</b> and <b>order.paid</b>, set a secret and paste the same secret here.
        </p>
        <div className="flex min-w-0 items-center gap-2">
          <code className="min-w-0 flex-1 truncate rounded-lg border bg-background px-2.5 py-2 text-xs">{webhookUrl}</code>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="shrink-0 bg-background"
            onClick={async () => {
              if (await copyText(webhookUrl)) toast.success("Webhook URL copied");
            }}
          >
            <Copy className="size-3.5" /> Copy
          </Button>
        </div>
        <Input
          type="password"
          value={webhookSecret}
          onChange={(e) => setWebhookSecret(e.target.value.trim())}
          placeholder={hasWebhookSecret ? "Webhook secret saved · leave empty to keep it" : "Webhook secret"}
          aria-label="Webhook secret"
          className="bg-background font-mono"
          autoComplete="new-password"
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <a
          href="https://dashboard.razorpay.com/signup"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
        >
          Create a Razorpay account <ExternalLink className="size-3" />
        </a>
        <Button type="button" onClick={save} disabled={busy || !dirty}>
          {busy && <Loader2 className="size-4 animate-spin" />} Save online payments
        </Button>
      </div>
    </Section>
  );
}
