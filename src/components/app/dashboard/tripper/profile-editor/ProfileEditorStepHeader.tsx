interface ProfileEditorStepHeaderProps {
  eyebrow: string;
  lead: string;
  title: string;
}

/** Eyebrow + editorial heading that opens each step. */
export function ProfileEditorStepHeader({ eyebrow, lead, title }: ProfileEditorStepHeaderProps) {
  return (
    <header className="flex flex-col gap-3" data-component="ProfileEditorStepHeader">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">{eyebrow}</p>
      <h2 className="font-barlow-condensed text-3xl font-bold uppercase leading-none text-ink sm:text-4xl">
        {title}
      </h2>
      <p className="max-w-2xl text-[15px] text-neutral-600">{lead}</p>
    </header>
  );
}
