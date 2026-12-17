"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { saveSettings } from "@/app/admin/actions";
import type { StoreSettings } from "@/lib/settings";

export type SettingsFormApi = {
  values: StoreSettings;
  set: <K extends keyof StoreSettings>(key: K, value: StoreSettings[K]) => void;
};

/** Holds settings state, renders children with a setter, and saves the listed keys. */
export function SettingsForm({
  initial,
  keys,
  children,
  after,
}: {
  initial: StoreSettings;
  keys: (keyof StoreSettings)[];
  children: (api: SettingsFormApi) => React.ReactNode;
  /** Rendered below the form, outside it, for sections with their own save button. */
  after?: React.ReactNode;
}) {
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const [pending, startTransition] = useTransition();
  const dirty = keys.some((k) => values[k] !== initial[k]);

  const set: SettingsFormApi["set"] = (key, value) => setValues((v) => ({ ...v, [key]: value }));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const payload = Object.fromEntries(keys.map((k) => [k, values[k]])) as Partial<StoreSettings>;
    startTransition(async () => {
      const res = await saveSettings(payload);
      if (!res.ok) return void toast.error(res.error);
      toast.success("Settings saved");
      router.refresh();
    });
  }

  return (
    <div className="pb-24">
      <form onSubmit={submit} className="space-y-4">
        {children({ values, set })}
        <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-background/95 backdrop-blur lg:left-60">
          <div className="safe-bottom mx-auto flex max-w-6xl items-center justify-end gap-3 p-3 sm:px-6">
            {dirty && <span className="animate-rise text-sm text-muted-foreground">Unsaved changes</span>}
            <Button type="submit" className="h-10 min-w-32" disabled={pending || !dirty}>
              {pending ? "Saving..." : "Save changes"}
            </Button>
          </div>
        </div>
      </form>
      {after}
    </div>
  );
}
