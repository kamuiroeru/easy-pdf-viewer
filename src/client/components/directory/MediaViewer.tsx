import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { FILE_FORMAT, type DirectoryEntry } from "@s/directory";

const navigationButtonClassName =
  "grid size-9 place-items-center rounded-md hover:enabled:bg-white/15 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#c3f5a0] active:enabled:scale-97 disabled:opacity-40 pointer-coarse:size-11";

export function MediaViewer(props: {
  entry: Extract<DirectoryEntry, { kind: "file" }>;
  nearbyImages: readonly Extract<DirectoryEntry, { kind: "file" }>[];
  onClose: () => void;
  onPrevious: (() => void) | undefined;
  onNext: (() => void) | undefined;
}) {
  const { entry, nearbyImages, onClose, onPrevious, onNext } = props;
  const dialog = useRef<HTMLDialogElement>(null);
  const isVideo = entry.format === FILE_FORMAT.WEBM;
  const images = isVideo ? nearbyImages : [entry, ...nearbyImages];

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-label={entry.name}
      className="m-auto h-[calc(100dvh-1rem)] max-h-none w-[calc(100%-1rem)] max-w-none grid-rows-[auto_minmax(0,1fr)] overflow-hidden rounded-xl bg-[#101713] text-[#edf3ef] backdrop:bg-black/80 open:grid"
    >
      <div className="flex items-center justify-between gap-2 py-0.5 pr-1 pl-3">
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
      <div className="grid min-h-0 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)_auto]">
        <div className="col-start-1 row-start-1 min-h-0">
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
          className={`z-10 col-start-1 m-2 flex w-fit self-end rounded-lg bg-black/65 p-0.5 ring-1 ring-white/15 ${isVideo ? "row-start-2" : "row-start-1"}`}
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
