import { Check, X } from "lucide-react";
import type { Order } from "@/lib/types";
import { STATUS_HINT, STATUS_LABEL, TRACK_STEPS, formatDateTime } from "@/lib/order-status";
import { cn } from "@/lib/utils";

/** Vertical tracking timeline like Flipkart / Amazon. */
export function OrderTimeline({ order }: { order: Pick<Order, "status" | "events"> }) {
  const events = order.events ?? [];
  const lastAt = (status: string) => [...events].reverse().find((e) => e.status === status)?.at;

  if (order.status === "cancelled") {
    const placedAt = lastAt("placed");
    const cancelledAt = lastAt("cancelled");
    return (
      <ol className="relative space-y-6">
        <Step done title={STATUS_LABEL.placed} time={placedAt} line="bg-red-300" />
        <li className="relative flex gap-4">
          <span className="animate-pop z-10 flex size-7 shrink-0 items-center justify-center rounded-full bg-red-500 text-white">
            <X className="size-4" strokeWidth={3} />
          </span>
          <div>
            <p className="font-semibold text-red-700">{STATUS_LABEL.cancelled}</p>
            {cancelledAt && <p className="text-xs text-muted-foreground">{formatDateTime(cancelledAt)}</p>}
          </div>
        </li>
      </ol>
    );
  }

  const current = Math.max(0, TRACK_STEPS.indexOf(order.status));
  return (
    <ol className="relative space-y-6">
      {TRACK_STEPS.map((step, i) => (
        <Step
          key={step}
          done={i <= current}
          active={i === current}
          title={STATUS_LABEL[step]}
          hint={i === current ? STATUS_HINT[step] : undefined}
          time={i <= current ? lastAt(step) : undefined}
          line={i < TRACK_STEPS.length - 1 ? (i < current ? "bg-emerald-500" : "bg-border") : undefined}
          delay={i * 90}
        />
      ))}
    </ol>
  );
}

function Step({
  done,
  active,
  title,
  hint,
  time,
  line,
  delay = 0,
}: {
  done: boolean;
  active?: boolean;
  title: string;
  hint?: string;
  time?: string;
  line?: string;
  delay?: number;
}) {
  return (
    <li className="animate-rise relative flex gap-4" style={{ animationDelay: `${delay}ms` }}>
      {line && <span className={cn("absolute top-7 left-[13px] h-[calc(100%-4px)] w-0.5", line)} />}
      <span
        className={cn(
          "relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
          done ? "border-emerald-500 bg-emerald-500 text-white" : "border-border bg-background",
        )}
      >
        {done && <Check className="size-4" strokeWidth={3} />}
        {active && <span className="absolute inset-0 animate-ping rounded-full bg-emerald-400/40" />}
      </span>
      <div className="min-w-0 pt-0.5">
        <p className={cn("font-semibold", !done && "text-muted-foreground")}>{title}</p>
        {hint && <p className="text-sm text-foreground/80">{hint}</p>}
        {time && <p className="text-xs text-muted-foreground">{formatDateTime(time)}</p>}
      </div>
    </li>
  );
}
