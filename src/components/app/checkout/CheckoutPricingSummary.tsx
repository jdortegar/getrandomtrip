"use client";

import { AlertCircle, Gift, Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { LocalPriceApprox } from "@/components/common/LocalPriceApprox";
import { useDisplayCurrency } from "@/components/providers/CurrencyProvider";
import type { Dictionary } from "@/lib/i18n/dictionaries";

interface CheckoutPricingSummaryProps {
  addonsPerPaxCombined: number;
  appliedPromocode: string | null;
  basePerPax: number;
  checkoutCopy: Dictionary["journey"]["checkout"];
  filterFeeDescription: string;
  filterFeePaxLine: string;
  filtersPerPax: number;
  onApplyPromocode: () => void;
  onPromocodeChange: (value: string) => void;
  onRemovePromocode: () => void;
  onTogglePromocodeInput: () => void;
  promoDiscount: number;
  promoError: string | null;
  promoLoading: boolean;
  promocode: string;
  showPromocodeInput: boolean;
  totalPerPax: number;
  totalTrip: number;
  usd: (value: number) => string;
}

export function CheckoutPricingSummary({
  addonsPerPaxCombined,
  appliedPromocode,
  basePerPax,
  checkoutCopy,
  filterFeeDescription,
  filterFeePaxLine,
  filtersPerPax,
  onApplyPromocode,
  onPromocodeChange,
  onRemovePromocode,
  onTogglePromocodeInput,
  promoDiscount,
  promoError,
  promoLoading,
  promocode,
  showPromocodeInput,
  totalPerPax,
  totalTrip,
  usd,
}: CheckoutPricingSummaryProps) {
  const discountedTotal = totalTrip - promoDiscount;
  const { formatApprox } = useDisplayCurrency();
  const approxTotal = formatApprox(
    promoDiscount > 0 ? discountedTotal : totalTrip,
  );

  return (
    <div className="mt-6 border-t border-gray-200 pt-4" data-component="CheckoutPricingSummary">
      <div className="flex items-start justify-between gap-4">
        <p className="font-barlow text-lg font-bold text-ink">
          {checkoutCopy.summaryHeroPriceCaption}
        </p>
        <div className="shrink-0 text-right">
          <p className="font-barlow-condensed text-xl font-bold text-ink">
            {usd(basePerPax)}
          </p>
          <LocalPriceApprox
            className="mt-0.5 text-sm text-gray-500"
            usd={basePerPax}
          />
        </div>
      </div>

      <div className="mt-4 flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className="font-barlow text-base font-bold text-ink">
            {checkoutCopy.filterFeeLabel}
          </p>
          <p className="mt-1 font-barlow text-sm font-normal text-gray-600">
            {filterFeeDescription}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-barlow-condensed text-xl font-bold text-ink">
            {usd(filtersPerPax)}
          </p>
          <LocalPriceApprox
            className="mt-0.5 text-sm text-gray-500"
            usd={filtersPerPax}
          />
        </div>
      </div>

      {addonsPerPaxCombined > 0 ? (
        <div className="mt-4 flex items-start justify-between gap-4">
          <p className="font-barlow text-lg font-bold text-ink">
            {checkoutCopy.addonsPerPersonLabel}
          </p>
          <div className="shrink-0 text-right">
            <p className="font-barlow-condensed text-xl font-bold text-ink">
              {usd(addonsPerPaxCombined)}
            </p>
            <LocalPriceApprox
              className="mt-0.5 text-sm text-gray-500"
              usd={addonsPerPaxCombined}
            />
          </div>
        </div>
      ) : null}

      <div className="mt-4 flex items-start justify-between gap-4 border-t border-gray-200 pt-3">
        <p className="font-barlow text-lg font-bold text-ink">
          {checkoutCopy.subtotalPerPersonLabel}
        </p>
        <div className="shrink-0 text-right">
          <p className="font-barlow-condensed text-xl font-bold text-ink">
            {usd(totalPerPax)}
          </p>
          <LocalPriceApprox
            className="mt-0.5 text-sm text-gray-500"
            usd={totalPerPax}
          />
        </div>
      </div>

      {/* Promo code */}
      {appliedPromocode ? (
        <div className="mt-5 flex items-stretch overflow-hidden rounded-xl border border-green-200">
          <div className="flex items-center justify-center bg-green-700 px-3.5 text-white">
            <Gift aria-hidden className="h-5 w-5" />
          </div>
          <div className="flex min-w-0 flex-1 items-center justify-between gap-3 bg-green-50 px-4 py-3">
            <div className="min-w-0">
              <p className="truncate font-barlow text-base font-bold tracking-[0.06em] text-green-800">
                {appliedPromocode}
              </p>
              <Button
                className="h-auto min-h-0 border-0 p-0 text-xs"
                disabled={promoLoading}
                onClick={onRemovePromocode}
                size="sm"
                type="button"
                variant="link"
              >
                {checkoutCopy.promoRemove}
              </Button>
            </div>
            <p className="shrink-0 whitespace-nowrap font-barlow-condensed text-xl font-bold text-green-800">
              {`- ${usd(promoDiscount)}`}
            </p>
          </div>
        </div>
      ) : showPromocodeInput ? (
        <div className="mt-5 rounded-xl border-2 border-dashed border-primary bg-secondary/10 p-4">
          <div className="mb-2.5 flex items-center justify-between gap-3">
            <p className="flex items-center gap-2 font-barlow text-base font-bold text-ink">
              <Gift aria-hidden className="h-5 w-5 text-primary" />
              {checkoutCopy.promoTitle}
            </p>
            <Button
              className="h-auto min-h-0 border-0 p-0 text-xs"
              onClick={onTogglePromocodeInput}
              size="sm"
              type="button"
              variant="link"
            >
              {checkoutCopy.promoClose}
            </Button>
          </div>
          <div className="flex items-center gap-2">
            <Input
              aria-invalid={promoError ? true : undefined}
              aria-label={checkoutCopy.promoTitle}
              autoFocus
              className={cn(
                "rounded-sm bg-white uppercase tracking-[0.06em] placeholder:normal-case placeholder:tracking-normal",
                promoError && "border-red-600 bg-red-50",
              )}
              disabled={promoLoading}
              onChange={(e) => onPromocodeChange(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && onApplyPromocode()}
              placeholder={checkoutCopy.promoPlaceholder}
              type="text"
              value={promocode}
            />
            <Button
              aria-busy={promoLoading || undefined}
              disabled={promoLoading || !promocode.trim()}
              onClick={onApplyPromocode}
              size="sm"
              type="button"
            >
              {promoLoading ? (
                <Loader2 aria-hidden className="h-4 w-4 animate-spin" />
              ) : null}
              {checkoutCopy.promoApply}
            </Button>
          </div>
          {promoError ? (
            <p
              className="mt-2 flex items-start gap-1.5 text-sm text-red-600"
              role="alert"
            >
              <AlertCircle aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{promoError}</span>
            </p>
          ) : null}
        </div>
      ) : (
        <button
          className="mt-5 flex w-full cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed border-secondary bg-secondary/10 px-4 py-3.5 text-left transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-primary"
          onClick={onTogglePromocodeInput}
          type="button"
        >
          <Gift aria-hidden className="h-5 w-5 shrink-0 text-primary" />
          <span className="min-w-0 flex-1">
            <span className="block font-barlow text-base font-bold text-ink">
              {checkoutCopy.promoTriggerTitle}
            </span>
            <span className="block text-sm text-neutral-600">
              {checkoutCopy.promoTriggerHint}
            </span>
          </span>
          <Plus aria-hidden className="h-5 w-5 shrink-0 text-primary" />
        </button>
      )}

      <div className="mt-5 flex items-start justify-between gap-4 border-t border-gray-200 pt-4">
        <div className="min-w-0 flex-1">
          <p className="flex items-end gap-1 font-barlow-condensed text-3xl font-bold text-ink">
            {checkoutCopy.totalLabel}
            <span className="mt-1 font-barlow text-lg font-normal text-gray-600">
              {filterFeePaxLine}
            </span>
          </p>
        </div>
        <div className="shrink-0 text-right">
          {promoDiscount > 0 ? (
            <p className="font-barlow-condensed text-lg font-bold text-neutral-400 line-through">
              {usd(totalTrip)}
            </p>
          ) : null}
          <p className="font-barlow-condensed text-3xl font-bold text-ink">
            {usd(promoDiscount > 0 ? discountedTotal : totalTrip)}
          </p>
          {approxTotal ? (
            <p className="mt-1 text-sm text-neutral-500">{approxTotal}</p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
