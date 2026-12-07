import { useEffect, useId, useState, type KeyboardEvent } from "react";

interface UseComboboxKeyboardOptions<T> {
  /** Suggestions as rendered, in order. */
  items: readonly T[];
  /** Whether the suggestion list is visible and its items can be navigated. */
  listOpen: boolean;
  setOpen: (open: boolean) => void;
  onPick: (item: T) => void;
  /** The caller's own handler; gets every key this hook doesn't handle. */
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
}

/**
 * Keyboard and screen-reader wiring for a text input with a suggestion list
 * (WAI-ARIA combobox, focus stays in the input): Arrow Up/Down move the
 * highlight, Enter picks the highlighted suggestion, Escape closes the list.
 * Enter with nothing highlighted still reaches the caller's `onKeyDown`.
 */
export function useComboboxKeyboard<T>({
  items,
  listOpen,
  setOpen,
  onPick,
  onKeyDown,
}: UseComboboxKeyboardOptions<T>) {
  const listId = useId();
  const [activeIndex, setActiveIndex] = useState(-1);
  // A new result list starts with nothing highlighted.
  const [prevItems, setPrevItems] = useState(items);
  if (prevItems !== items) {
    setPrevItems(items);
    setActiveIndex(-1);
  }

  const optionId = (index: number) => `${listId}-option-${index}`;
  const highlighted = listOpen && activeIndex >= 0 && activeIndex < items.length;

  useEffect(() => {
    if (!highlighted) return;
    document.getElementById(optionId(activeIndex))?.scrollIntoView?.({ block: "nearest" });
    // optionId only depends on listId, which never changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex, highlighted]);

  const pick = (item: T) => {
    setActiveIndex(-1);
    onPick(item);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const count = items.length;
    if ((event.key === "ArrowDown" || event.key === "ArrowUp") && count > 0) {
      event.preventDefault();
      setOpen(true);
      const step = event.key === "ArrowDown" ? 1 : -1;
      const from = listOpen ? activeIndex : -1;
      setActiveIndex(from < 0 ? (step === 1 ? 0 : count - 1) : (from + step + count) % count);
      return;
    }
    if (event.key === "Enter" && highlighted) {
      event.preventDefault();
      pick(items[activeIndex]);
      return;
    }
    if (event.key === "Escape" && listOpen) {
      event.preventDefault();
      setActiveIndex(-1);
      setOpen(false);
      return;
    }
    onKeyDown?.(event);
  };

  return {
    inputProps: {
      "aria-activedescendant": highlighted ? optionId(activeIndex) : undefined,
      "aria-autocomplete": "list" as const,
      "aria-controls": listId,
      "aria-expanded": listOpen,
      onKeyDown: handleKeyDown,
      role: "combobox" as const,
    },
    listProps: { id: listId, role: "listbox" as const },
    optionProps: (index: number) => ({
      "aria-selected": index === activeIndex,
      id: optionId(index),
      // Keep focus in the input so typing and the keyboard keep working.
      onMouseDown: (event: { preventDefault: () => void }) => event.preventDefault(),
      onMouseEnter: () => setActiveIndex(index),
      role: "option" as const,
    }),
    isActive: (index: number) => highlighted && index === activeIndex,
    pick,
  };
}
