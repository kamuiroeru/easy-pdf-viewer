import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useRef, useState, type MouseEvent, type TouchEvent } from "react";
import { FILE_FORMAT, type DirectoryEntry } from "@s/directory";

const navigationButtonClassName =
  "grid size-9 place-items-center rounded-md hover:enabled:bg-white/15 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#c3f5a0] active:enabled:scale-97 disabled:opacity-40 pointer-coarse:size-11";
const MIN_SWIPE_DISTANCE_PX = 48;
const MAX_TAP_DISTANCE_PX = 10;

export function MediaViewer(props: {
  entry: Extract<DirectoryEntry, { kind: "file" }>;
  nearbyImages: readonly Extract<DirectoryEntry, { kind: "file" }>[];
  onClose: () => void;
  onPrevious: (() => void) | undefined;
  onNext: (() => void) | undefined;
}) {
  const { entry, nearbyImages, onClose, onPrevious, onNext } = props;
  const dialog = useRef<HTMLDialogElement>(null);
  const swipeStart = useRef<{ x: number; y: number; path: string } | null>(null);
  const lastTouch = useRef(0);
  const [controlsVisible, setControlsVisible] = useState(true);
  const isVideo = entry.format === FILE_FORMAT.WEBM;
  const images = isVideo ? nearbyImages : [entry, ...nearbyImages];

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  function handleTouchStart(event: TouchEvent<HTMLDivElement>): void {
    lastTouch.current = Date.now();
    const touch = event.touches[0];
    swipeStart.current =
      !isVideo && event.touches.length === 1 && touch
        ? { x: touch.clientX, y: touch.clientY, path: entry.path }
        : null;
  }

  function handleTap(clientX: number, element: HTMLDivElement): void {
    const bounds = element.getBoundingClientRect();
    const position = (clientX - bounds.left) / bounds.width;
    if (position <= 0.2) onPrevious?.();
    else if (position >= 0.8) onNext?.();
    else setControlsVisible((visible) => !visible);
  }

  function handleClick(event: MouseEvent<HTMLDivElement>): void {
    if (!isVideo && Date.now() - lastTouch.current > 700) {
      handleTap(event.clientX, event.currentTarget);
    }
  }

  function handleTouchEnd(event: TouchEvent<HTMLDivElement>): void {
    lastTouch.current = Date.now();
    const start = swipeStart.current;
    swipeStart.current = null;
    const touch = event.changedTouches[0];
    if (!start || start.path !== entry.path || !touch || event.touches.length !== 0) return;

    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    const horizontalDistance = Math.abs(dx);
    if (horizontalDistance <= MAX_TAP_DISTANCE_PX && Math.abs(dy) <= MAX_TAP_DISTANCE_PX) {
      event.preventDefault();
      handleTap(touch.clientX, event.currentTarget);
      return;
    }
    if (dy >= MIN_SWIPE_DISTANCE_PX && dy > horizontalDistance) {
      event.preventDefault();
      dialog.current?.close();
      return;
    }
    if (horizontalDistance < MIN_SWIPE_DISTANCE_PX || horizontalDistance <= Math.abs(dy)) return;

    event.preventDefault();

    if (dx < 0) {
      onNext?.();
    } else {
      onPrevious?.();
    }
  }

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-label={entry.name}
      className={`m-auto h-[calc(100dvh-1rem)] max-h-none w-[calc(100%-1rem)] max-w-none overflow-hidden rounded-xl bg-[#101713] text-[#edf3ef] backdrop:bg-black/80 open:grid ${isVideo ? "grid-rows-[auto_minmax(0,1fr)]" : "image-viewer grid-rows-[minmax(0,1fr)]"}`}
    >
      <div
        className={`flex items-center justify-between gap-2 py-0.5 pr-1 pl-3 ${isVideo ? "" : "z-10 col-start-1 row-start-1 m-2 self-start rounded-lg bg-black/65 ring-1 ring-white/15"} ${!isVideo && !controlsVisible ? "hidden" : ""}`}
      >
        <h2 className="truncate text-xs" title={entry.name}>
          {entry.name}
        </h2>
        <button
          aria-label="閉じる"
          onClick={() => dialog.current?.close()}
          className="grid size-8 shrink-0 place-items-center rounded-md hover:bg-white/15 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#c3f5a0] active:scale-97 pointer-coarse:size-11"
        >
          <X aria-hidden="true" size={16} />
        </button>
      </div>
      <div
        className={`grid min-h-0 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)_auto] ${isVideo ? "" : "col-start-1 row-start-1"}`}
      >
        <div
          className={`col-start-1 row-start-1 min-h-0 ${isVideo ? "" : "touch-pinch-zoom"}`}
          onClick={handleClick}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={() => {
            swipeStart.current = null;
          }}
        >
          {images.map((image) => {
            const isCurrent = image.path === entry.path;
            return (
              <img
                key={image.path}
                className="size-full object-contain"
                src={`/api/files?path=${encodeURIComponent(image.path)}`}
                alt={isCurrent ? image.name : ""}
                hidden={!isCurrent}
                loading="eager"
                fetchPriority={isCurrent ? "auto" : "low"}
              />
            );
          })}
          {isVideo && (
            <video
              key={entry.path}
              className="size-full object-contain"
              src={`/api/files?path=${encodeURIComponent(entry.path)}`}
              controls
              preload="metadata"
            />
          )}
        </div>
        <div
          className={`z-10 col-start-1 m-2 flex w-fit self-end rounded-lg bg-black/65 p-0.5 ring-1 ring-white/15 ${isVideo ? "row-start-2" : "row-start-1"} ${!isVideo && !controlsVisible ? "hidden" : ""}`}
        >
          <button
            aria-label="前のメディア"
            disabled={!onPrevious}
            onClick={onPrevious}
            className={navigationButtonClassName}
          >
            <ChevronLeft aria-hidden="true" size={18} />
          </button>
          <button
            aria-label="次のメディア"
            disabled={!onNext}
            onClick={onNext}
            className={navigationButtonClassName}
          >
            <ChevronRight aria-hidden="true" size={18} />
          </button>
        </div>
      </div>
    </dialog>
  );
}
