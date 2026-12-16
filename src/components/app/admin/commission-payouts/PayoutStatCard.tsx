import { cn } from "@/lib/utils";
import { formatCents } from "./payoutSelection";

interface PayoutStatCardProps {
  cents: number;
  label: string;
  locale: string;
  strong?: boolean;
}

/** One summary figure of a Tripper's payout page. */
export function PayoutStatCard({ cents, label, locale, strong = false }: PayoutStatCardProps) {
  return (
    <div className="bg-white p-4 ring-1 ring-gray-200 rounded-xl shadow-sm">
      <p className="font-semibold text-[11px] text-ink tracking-[0.14em] uppercase">{label}</p>
      <p
        className={cn(
          "font-barlow-condensed leading-none mt-1 text-ink",
          strong ? "font-bold text-4xl" : "font-semibold text-3xl",
        )}
      >
        {formatCents(cents, locale)}
      </p>
    </div>
  );
}
