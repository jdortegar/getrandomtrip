interface TripperProfileStripIconProps {
  name: "map" | "support";
}

/** Line drawings of the strip under the hero: a shield for support, a folded map with a pin for the places. */
export function TripperProfileStripIcon({ name }: TripperProfileStripIconProps) {
  return (
    <svg
      aria-hidden
      className="h-11 w-11 shrink-0 text-primary md:h-[63px] md:w-[63px]"
      data-component="TripperProfileStripIcon"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2.4"
      viewBox="0 0 64 64"
    >
      {name === "support" ? (
        <>
          <path d="M32 5C24 11 15 14 7 16v15c0 13 9 24 25 30 16-6 25-17 25-30V16C49 14 40 11 32 5Z" />
          <path d="m20 32 9 9 17-17M13 24v-4l9-3M43 49l5-6" />
        </>
      ) : (
        <>
          <path d="m5 20 18-8 17 8 19-8v35l-19 8-17-8-18 8V20ZM23 12v35m17-19v27" />
          <path className="fill-ground" d="M51 4a10 10 0 0 0-10 10c0 7 10 18 10 18s10-11 10-18A10 10 0 0 0 51 4Z" />
          <circle cx="51" cy="14" r="3" />
          <path d="M11 38c9-15 20-12 25-3s10 8 17 1" strokeDasharray="3 4" />
        </>
      )}
    </svg>
  );
}
