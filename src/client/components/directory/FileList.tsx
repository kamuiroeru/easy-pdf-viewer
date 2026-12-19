import { FileImage, FileVideo } from "lucide-react";
import { useMemo, useState } from "react";
import { FILE_FORMAT, type DirectoryEntry } from "@s/directory";
import { MediaViewer } from "./MediaViewer";
import { useLazyPreviews } from "./useLazyPreviews";

type FileEntry = Extract<DirectoryEntry, { kind: "file" }>;

function formatFileSize(bytes: number): string {
  if (bytes < 1000) return `${bytes} B`;

  let size = bytes / 1000;
  for (const unit of ["KB", "MB"]) {
    const rounded = Math.round(size * 10) / 10;
    if (rounded < 1000) return `${rounded} ${unit}`;
    size /= 1000;
  }
  return `${Math.round(size * 10) / 10} GB`;
}

function getNearbyImages(media: readonly FileEntry[], selectedIndex: number): FileEntry[] {
  if (selectedIndex < 0) return [];

  const images: FileEntry[] = [];
  for (const direction of [-1, 1]) {
    let count = 0;
    for (let index = selectedIndex + direction; count < 2; index += direction) {
      const entry = media[index];
      if (!entry) break;
      if (entry.format !== FILE_FORMAT.WEBM) {
        images.push(entry);
        count++;
      }
    }
  }
  return images;
}

function FileCard(props: {
  entry: FileEntry;
  onOpen: (entry: FileEntry) => void;
  loadPreview: boolean;
  imageLoading: "lazy" | undefined;
}) {
  const { entry, onOpen, loadPreview, imageLoading } = props;
  const [imageFailed, setImageFailed] = useState(false);
  const fileUrl = `/api/files?path=${encodeURIComponent(entry.path)}`;
  const imageUrl =
    entry.format === FILE_FORMAT.PDF
      ? `/api/thumbnails?path=${encodeURIComponent(entry.path)}`
      : fileUrl;
  const preview = entry.format !== FILE_FORMAT.WEBM && !imageFailed;
  if (entry.format !== FILE_FORMAT.PDF && entry.format !== FILE_FORMAT.WEBM) {
    return (
      <button
        className="flex aspect-square w-full items-center justify-center overflow-hidden rounded-lg bg-[#14271c] text-[#9eafa3] focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-[#c3f5a0]"
        aria-label={entry.name}
        data-preview-path={preview && !loadPreview ? entry.path : undefined}
        onClick={() => onOpen(entry)}
      >
        {preview && loadPreview ? (
          <img
            className="h-full w-full object-contain"
            src={fileUrl}
            alt=""
            loading={imageLoading}
            onError={() => setImageFailed(true)}
          />
        ) : (
          <FileImage aria-hidden="true" />
        )}
      </button>
    );
  }
  const fileSize = formatFileSize(entry.sizeBytes);
  const content = (
    <>
      <span
        className="relative flex min-h-20 w-16 shrink-0 items-center justify-center self-stretch overflow-hidden rounded-l-lg bg-[#14271c] text-[#9eafa3]"
        aria-hidden="true"
        data-preview-path={preview && !loadPreview ? entry.path : undefined}
      >
        {preview && loadPreview ? (
          <img
            className="absolute inset-0 h-full w-full object-contain"
            src={imageUrl}
            alt=""
            loading={imageLoading}
            onError={() => setImageFailed(true)}
          />
        ) : entry.format === FILE_FORMAT.WEBM ? (
          <FileVideo />
        ) : (
          <FileImage />
        )}
      </span>
      <span className="min-w-0 py-2 text-xs leading-normal font-semibold [overflow-wrap:anywhere]">
        <span className="block">{entry.name}</span>
        <span className="block text-[10px] font-normal text-[#9eafa3]">{fileSize}</span>
      </span>
    </>
  );

  return entry.format === FILE_FORMAT.PDF ? (
    <a
      className="flex h-full items-center gap-2 rounded-lg bg-[#20382a] pr-2 hover:bg-[#294735]"
      href={`/pdf?${new URLSearchParams({ path: entry.path })}`}
      aria-label={entry.name}
      aria-description={fileSize}
      target="_blank"
      rel="noopener noreferrer"
    >
      {content}
    </a>
  ) : (
    <button
      className="flex h-full w-full items-center gap-2 rounded-lg bg-[#20382a] pr-2 text-left hover:bg-[#294735] focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-[#c3f5a0]"
      aria-label={entry.name}
      aria-description={fileSize}
      onClick={() => onOpen(entry)}
    >
      {content}
    </button>
  );
}

export function FileList(props: { files: DirectoryEntry[] }) {
  const { files } = props;
  const { listRef, shouldLoadPreview, imageLoading } = useLazyPreviews(files);
  const [selected, setSelected] = useState<FileEntry | null>(null);
  const media = useMemo(
    () =>
      files
        .filter((entry) => entry.kind === "file")
        .filter(({ format }) => format !== FILE_FORMAT.PDF),
    [files],
  );
  const selectedIndex = media.findIndex((entry) => entry.path === selected?.path);
  const previous = selectedIndex > 0 ? media[selectedIndex - 1] : undefined;
  const next = selectedIndex >= 0 ? media[selectedIndex + 1] : undefined;

  return (
    <section className="mt-3" aria-labelledby="files-heading">
      <h2 className="mb-1 text-sm leading-normal font-semibold" id="files-heading">
        Files{" "}
        <span className="ml-1 text-xs leading-normal font-normal text-[#9eafa3]">
          {files.length}
        </span>
      </h2>
      <ul
        ref={listRef}
        className="grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,10rem),1fr))] gap-1.5 p-0"
      >
        {files.map(
          (entry) =>
            entry.kind === "file" && (
              <li className="min-w-0" key={entry.path}>
                <FileCard
                  entry={entry}
                  onOpen={setSelected}
                  loadPreview={shouldLoadPreview(entry.path)}
                  imageLoading={imageLoading}
                />
              </li>
            ),
        )}
      </ul>
      {selected && (
        <MediaViewer
          entry={selected}
          nearbyImages={getNearbyImages(media, selectedIndex)}
          onClose={() => setSelected(null)}
          onPrevious={previous ? () => setSelected(previous) : undefined}
          onNext={next ? () => setSelected(next) : undefined}
        />
      )}
    </section>
  );
}
