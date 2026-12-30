interface Size {
  height: number;
  width: number;
}
interface Focus {
  x: number;
  y: number;
}

/** How far one arrow key press moves the framing, in percent. */
const KEY_STEP = 5;
const KEY_MOVES: Record<string, Focus> = {
  ArrowDown: { x: 0, y: -KEY_STEP },
  ArrowLeft: { x: KEY_STEP, y: 0 },
  ArrowRight: { x: -KEY_STEP, y: 0 },
  ArrowUp: { x: 0, y: KEY_STEP },
};

const clamp = (value: number) => Math.min(100, Math.max(0, Math.round(value)));

/**
 * Framing after dragging the photo by `moved` pixels. It follows the pointer:
 * only the part hidden by the frame can move, so an axis that fits stays put.
 */
export function dragFocus(start: Focus, moved: Focus, frame: Size, photo: Size): Focus {
  const scale = Math.max(frame.width / photo.width, frame.height / photo.height);
  const move = (from: number, delta: number, hidden: number) =>
    hidden > 1 ? clamp(from - (delta * 100) / hidden) : from;
  return {
    x: move(start.x, moved.x, photo.width * scale - frame.width),
    y: move(start.y, moved.y, photo.height * scale - frame.height),
  };
}

/** Framing after an arrow key, which pushes the photo that way; null for any other key. */
export function keyFocus(focus: Focus, key: string): Focus | null {
  const move = KEY_MOVES[key];
  return move ? { x: clamp(focus.x + move.x), y: clamp(focus.y + move.y) } : null;
}
