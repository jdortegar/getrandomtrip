interface ProfileLaunchNoticeProps {
  children: string;
}

/** Until the new public page launches, travelers still see the details from settings. */
export function ProfileLaunchNotice({ children }: ProfileLaunchNoticeProps) {
  return (
    <p
      className="rounded-xl bg-white px-4 py-3 text-sm text-ink ring-1 ring-gray-200"
      data-component="ProfileLaunchNotice"
    >
      {children}
    </p>
  );
}
