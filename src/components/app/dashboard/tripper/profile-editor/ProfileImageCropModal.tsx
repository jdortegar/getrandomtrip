"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import Img from "@/components/common/Img";
import { Button } from "@/components/ui/Button";
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle, Modal } from "@/components/ui/Modal";
import { dragFocus, keyFocus } from "@/lib/tripper-profile/crop";
import { framingStyle, isLocalUrl } from "@/lib/tripper-profile/framing";
import type { TripperProfileEditorDict } from "@/lib/types/dictionary";
import { cn } from "@/lib/utils";
import type { TripperProfileFramedImage } from "@/types/tripperProfile";

interface ProfileImageCropModalProps {
  aspectClassName: string;
  copy: TripperProfileEditorDict["identity"]["crop"];
  image: TripperProfileFramedImage;
  onApply: (image: TripperProfileFramedImage) => void;
  onClose: () => void;
  title: string;
}

interface Drag {
  focus: { x: number; y: number };
  pointer: { x: number; y: number };
}

/** Chooses which part of a photo stays visible, by dragging it or with the arrow keys. */
export function ProfileImageCropModal({
  aspectClassName,
  copy,
  image,
  onApply,
  onClose,
  title,
}: ProfileImageCropModalProps) {
  const [focus, setFocus] = useState({ x: image.x, y: image.y });
  const dragRef = useRef<Drag | null>(null);

  function handleKeyDown(event: KeyboardEvent) {
    const next = keyFocus(focus, event.key);
    if (!next) return;
    event.preventDefault();
    setFocus(next);
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { focus, pointer: { x: event.clientX, y: event.clientY } };
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    const photo = event.currentTarget.querySelector("img");
    if (!drag || !photo?.naturalWidth) return;
    setFocus(
      dragFocus(
        drag.focus,
        { x: event.clientX - drag.pointer.x, y: event.clientY - drag.pointer.y },
        { height: event.currentTarget.clientHeight, width: event.currentTarget.clientWidth },
        { height: photo.naturalHeight, width: photo.naturalWidth },
      ),
    );
  }

  /** The browser took the gesture over, so the photo goes back to where it was. */
  function handlePointerCancel() {
    if (dragRef.current) setFocus(dragRef.current.focus);
    dragRef.current = null;
  }

  return (
    <Modal className="max-w-xl p-6" onOpenChange={(open) => (open ? undefined : onClose())} open>
      <DialogHeader className="gap-2 text-left">
        <DialogTitle className="font-barlow-condensed text-3xl font-bold leading-none text-ink">{title}</DialogTitle>
        <DialogDescription className="text-sm text-neutral-600">{copy.instructions}</DialogDescription>
      </DialogHeader>
      <div
        aria-label={copy.instructions}
        className={cn(
          "relative mx-auto mt-5 cursor-grab touch-none select-none overflow-hidden rounded-xl bg-gray-100",
          "active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2",
          aspectClassName,
        )}
        data-component="ProfileImageCropModal"
        onKeyDown={handleKeyDown}
        onPointerCancel={handlePointerCancel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={() => {
          dragRef.current = null;
        }}
        role="group"
        tabIndex={0}
      >
        <Img
          alt=""
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          draggable={false}
          sizes="600px"
          src={image.url}
          style={framingStyle(focus)}
          unoptimized={isLocalUrl(image.url)}
        />
      </div>
      <p aria-live="polite" className="sr-only">
        {focus.x}% · {focus.y}%
      </p>
      <DialogFooter className="mt-6 flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button className="min-h-11 whitespace-nowrap sm:min-h-9" onClick={onClose} size="sm" type="button" variant="ghost">
          {copy.cancel}
        </Button>
        <Button
          className="min-h-11 whitespace-nowrap sm:min-h-9"
          onClick={() => onApply({ ...image, ...focus })}
          size="sm"
          type="button"
        >
          {copy.apply}
        </Button>
      </DialogFooter>
    </Modal>
  );
}
