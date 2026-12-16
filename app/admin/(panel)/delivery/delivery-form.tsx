"use client";

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, Section, ToggleRow } from "@/components/admin/form";
import { SettingsForm } from "@/components/admin/settings-form";
import type { StoreSettings } from "@/lib/settings";

export function DeliveryForm({ initial }: { initial: StoreSettings }) {
  return (
    <SettingsForm
      initial={initial}
      keys={["delivery_note", "show_location_form", "location_required", "free_delivery_enabled", "free_delivery_above"]}
    >
      {({ values, set }) => (
        <>
          <Section title="Delivery note" description="Shown on every product page.">
            <Textarea
              rows={3}
              value={values.delivery_note}
              onChange={(e) => set("delivery_note", e.target.value)}
              aria-label="Delivery note"
            />
          </Section>

          <Section
            title="Customer location form"
            description="Customers can enter pincode, city, state, delivery speed and date. It is added to the order message."
          >
            <ToggleRow
              label="Show location form on product page"
              checked={values.show_location_form}
              onCheckedChange={(v) => set("show_location_form", v)}
            />
            {values.show_location_form && (
              <ToggleRow
                label="Make location required"
                description="Customers must enter pincode, city and state before ordering"
                checked={values.location_required}
                onCheckedChange={(v) => set("location_required", v)}
              />
            )}
          </Section>

          <Section title="Free delivery offer" description="You decide when delivery is free.">
            <ToggleRow
              label="Enable free delivery offer"
              checked={values.free_delivery_enabled}
              onCheckedChange={(v) => set("free_delivery_enabled", v)}
            />
            {values.free_delivery_enabled && (
              <Field
                label={`Minimum order amount (${values.currency_symbol})`}
                htmlFor="free-above"
                hint="Set 0 to make delivery free on every order. You can also mark individual products as free delivery."
              >
                <Input
                  id="free-above"
                  type="number"
                  min={0}
                  value={values.free_delivery_above}
                  onChange={(e) => set("free_delivery_above", Number(e.target.value) || 0)}
                  className="max-w-48"
                />
              </Field>
            )}
          </Section>
        </>
      )}
    </SettingsForm>
  );
}
