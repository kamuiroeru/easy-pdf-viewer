import { FileImage, FileVideo } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { FILE_FORMAT, type DirectoryEntry } from "@s/directory";
import { MediaViewer } from "./MediaViewer";

function FileCard(props: {
  entry: Extract<DirectoryEntry, { kind: "file" }>;
  onOpen: (entry: Extract<DirectoryEntry, { kind: "file" }>) => void;
  previewVisible: boolean;
}) {
  const { entry, onOpen, previewVisible } = props;
  const [imageFailed, setImageFailed] = useState(false);
  const fileUrl = `/api/files?path=${encodeURIComponent(entry.path)}`;
  const imageUrl =
    entry.format === FILE_FORMAT.PDF
      ? `/api/thumbnails?path=${encodeURIComponent(entry.path)}`
      : fileUrl;
  const preview = entry.format !== FILE_FORMAT.WEBM && !imageFailed;
  const content = (
    <>
      <span
        className="relative flex min-h-20 w-16 shrink-0 items-center justify-center self-stretch overflow-hidden rounded-l-lg bg-[#14271c] text-[#9eafa3]"
        aria-hidden="true"
        data-preview-path={preview && !previewVisible ? entry.path : undefined}
      >
        {preview && previewVisible ? (
          <img
            className="absolute inset-0 h-full w-full object-cover"
            src={imageUrl}
            alt=""
            loading={typeof IntersectionObserver === "undefined" ? "lazy" : undefined}
            onError={() => setImageFailed(true)}
          />
        ) : entry.format === FILE_FORMAT.WEBM ? (
          <FileVideo />
        ) : (
          <FileImage />
        )}
      </span>
      <span className="min-w-0 py-2 text-xs leading-normal font-semibold [overflow-wrap:anywhere]">
        {entry.name}
      </span>
    </>
  );

  return entry.format === FILE_FORMAT.PDF ? (
    <a
      className="flex h-full items-center gap-2 rounded-lg bg-[#20382a] pr-2 hover:bg-[#294735]"
      href={fileUrl}
      target="_blank"
      rel="noopener noreferrer"
    >
      {content}
    </a>
  ) : (
    <button
      className="flex h-full w-full items-center gap-2 rounded-lg bg-[#20382a] pr-2 text-left hover:bg-[#294735] focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-[#c3f5a0]"
      aria-label={entry.name}
      onClick={() => onOpen(entry)}
    >
      {content}
    </button>
  );
}

export function FileList(props: { files: DirectoryEntry[] }) {
  const { files } = props;
  const list = useRef<HTMLUListElement>(null);
  const [visiblePreviews, setVisiblePreviews] = useState<ReadonlySet<string>>(() => new Set());
  const supportsObserver = typeof IntersectionObserver !== "undefined";
  const [selected, setSelected] = useState<Extract<DirectoryEntry, { kind: "file" }> | null>(null);
  const media = files.filter((entry) => entry.kind === "file" && entry.format !== FILE_FORMAT.PDF);
  const selectedIndex = media.findIndex((entry) => entry.path === selected?.path);
  const previous = selectedIndex > 0 ? media[selectedIndex - 1] : undefined;
  const next = selectedIndex >= 0 ? media[selectedIndex + 1] : undefined;

  useEffect(() => {
    if (!supportsObserver || !list.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const paths: string[] = [];
        for (const { target, isIntersecting, intersectionRatio } of entries) {
          const path = target.getAttribute("data-preview-path");
          if (path === null || !isIntersecting || intersectionRatio === 0) continue;
          observer.unobserve(target);
          paths.push(path);
        }
        if (paths.length > 0) {
          setVisiblePreviews((previous) => new Set([...previous, ...paths]));
        }
      },
      { threshold: Number.EPSILON },
    );

    for (const preview of list.current.querySelectorAll("[data-preview-path]")) {
      observer.observe(preview);
    }
    return () => observer.disconnect();
  }, [files, supportsObserver]);

  return (
    <section className="mt-3" aria-labelledby="files-heading">
      <h2 className="mb-1 text-sm leading-normal font-semibold" id="files-heading">
        Files{" "}
        <span className="ml-1 text-xs leading-normal font-normal text-[#9eafa3]">
          {files.length}
        </span>
      </h2>
      <ul
        ref={list}
        className="grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,10rem),1fr))] gap-1.5 p-0"
      >
        {files.map(
          (entry) =>
            entry.kind === "file" && (
              <li className="min-w-0" key={entry.path}>
                <FileCard
                  entry={entry}
                  onOpen={setSelected}
                  previewVisible={!supportsObserver || visiblePreviews.has(entry.path)}
                />
              </li>
            ),
        )}
      </ul>
      {selected && (
        <MediaViewer
          entry={selected}
          onClose={() => setSelected(null)}
          onPrevious={previous?.kind === "file" ? () => setSelected(previous) : undefined}
          onNext={next?.kind === "file" ? () => setSelected(next) : undefined}
        />
      )}
    </section>
  );
}
