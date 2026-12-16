"use client";

import { useEffect } from "react";
import type { Address } from "@/lib/types";
import { cn } from "@/lib/utils";
import { inputClass } from "./auth-forms";

export const INDIAN_STATES = [
  "Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh", "Chhattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jammu and Kashmir",
  "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya",
  "Mizoram", "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
  "Uttar Pradesh", "Uttarakhand", "West Bengal",
];

export const emptyAddress: Address = { name: "", phone: "", line1: "", line2: "", landmark: "", city: "", state: "", pincode: "" };

export function AddressFields({
  value,
  onChange,
  invalidField,
}: {
  value: Address;
  onChange: (next: Address) => void;
  invalidField?: string | null;
}) {
  const set = (key: keyof Address) => (e: React.ChangeEvent<HTMLInputElement>) => onChange({ ...value, [key]: e.target.value });

  useEffect(() => {
    if (!/^\d{6}$/.test(value.pincode) || (value.city && value.state)) return;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    fetch(`https://api.postalpincode.in/pincode/${value.pincode}`, { signal: controller.signal })
      .then((r) => r.json())
      .then((data) => {
        const office = data?.[0]?.PostOffice?.[0];
        if (office) onChange({ ...value, city: value.city || office.District || "", state: value.state || office.State || "" });
      })
      .catch(() => undefined)
      .finally(() => clearTimeout(timer));
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value.pincode]);

  const field = (key: keyof Address, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, className?: string) => (
    <label className={cn("block space-y-1", className)}>
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <input
        value={value[key]}
        onChange={set(key)}
        aria-invalid={invalidField === key || undefined}
        className={inputClass}
        {...props}
      />
    </label>
  );

  return (
    <div className="grid grid-cols-2 gap-3">
      {field("name", "Receiver's name", { autoComplete: "name", required: true, maxLength: 80 })}
      {field("phone", "Mobile number", { autoComplete: "tel-national", inputMode: "numeric", required: true, maxLength: 14 })}
      {field("line1", "House no., building, street", { autoComplete: "address-line1", required: true, maxLength: 120 }, "col-span-2")}
      {field("line2", "Area, locality (optional)", { autoComplete: "address-line2", maxLength: 120 }, "col-span-2")}
      {field("pincode", "Pincode", {
        autoComplete: "postal-code",
        inputMode: "numeric",
        required: true,
        maxLength: 6,
        onChange: (e) => {
          const pincode = e.target.value.replace(/\D/g, "").slice(0, 6);
          onChange(pincode !== value.pincode && pincode.length === 6 ? { ...value, pincode, city: "", state: "" } : { ...value, pincode });
        },
      })}
      {field("city", "City / district", { autoComplete: "address-level2", required: true, maxLength: 60 })}
      {field("state", "State", { list: "indian-states", autoComplete: "address-level1", required: true, maxLength: 60 })}
      {field("landmark", "Landmark (optional)", { maxLength: 80 })}
      <datalist id="indian-states">
        {INDIAN_STATES.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
    </div>
  );
}
