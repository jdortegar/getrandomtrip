import { cn } from "@/lib/utils";

export const formControlClass = cn(
  "bg-gray-100 border border-transparent outline-none px-6 py-4 rounded-xl text-base text-ink w-full",
  "placeholder:text-gray-500",
  "focus:border-primary focus:ring-2 focus:ring-primary/20",
  "disabled:cursor-not-allowed disabled:opacity-50",
);

export const formLabelClass = "block font-normal text-gray-600 text-base";

/** `sm` is for editing screens (dashboards). Public pages keep `default`. */
export type FormControlSize = "default" | "sm";

interface FormControlSizeClasses {
  control: string;
  label: string;
  /** Space between the label, the control and the hint. */
  stack: string;
}

export const formControlSizes: Record<FormControlSize, FormControlSizeClasses> = {
  default: { control: formControlClass, label: formLabelClass, stack: "gap-2" },
  sm: {
    // 44px tall. The text stays at 16px on phones: iOS zooms into anything smaller.
    control: cn(formControlClass, "min-h-11 px-3.5 py-[9px] rounded-lg", "sm:text-[15px]"),
    label: "block font-semibold text-ink text-sm",
    stack: "gap-1.5",
  },
};
