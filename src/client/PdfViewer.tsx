import { Download, LoaderCircle, Maximize, Minus, Plus, MoveHorizontal } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import {
  AnnotationEditorType,
  GlobalWorkerOptions,
  getDocument,
  PasswordResponses,
} from "pdfjs-dist";
import type { PDFPageView, PDFViewer as PdfJsViewer } from "pdfjs-dist/web/pdf_viewer.mjs";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import "pdfjs-dist/web/pdf_viewer.css";
import { directoryUrl } from "@fe/components/directory/directoryUrl";

GlobalWorkerOptions.workerSrc = workerUrl;

export function Component() {
  const [params] = useSearchParams();
  const path = params.get("path") ?? "";
  const disableStream = params.get("stream") === "off";
  return (
    <PdfViewer
      key={JSON.stringify([path, disableStream])}
      path={path}
      disableStream={disableStream}
    />
  );
}

function PdfViewer(props: { path: string; disableStream: boolean }) {
  const { path, disableStream } = props;
  const containerRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<HTMLDivElement>(null);
  const viewerApiRef = useRef<PdfJsViewer | null>(null);
  const [zoom, setZoom] = useState<{ scale: number; presetValue?: string } | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [passwordReason, setPasswordReason] = useState<number | null>(null);
  const passwordCallback = useRef<((password: string) => void) | null>(null);
  const fileUrl = `/api/files?${new URLSearchParams({ path })}`;

  useEffect(() => {
    const container = containerRef.current;
    const viewerElement = viewerRef.current;
    if (!container || !viewerElement || !path) return;
    const controller = new AbortController();
    const { signal } = controller;
    const loadingTask = getDocument({
      url: fileUrl,
      cMapUrl: "/assets/pdfjs/cmaps/",
      cMapPacked: true,
      standardFontDataUrl: "/assets/pdfjs/standard_fonts/",
      wasmUrl: "/assets/pdfjs/wasm/",
      iccUrl: "/assets/pdfjs/iccs/",
      // Keep page initialization lazy while allowing streaming and range requests.
      // stream=off restores range-only fetching for comparison.
      disableAutoFetch: true,
      disableStream,
    });
    loadingTask.onProgress = ({ loaded, total }: { loaded: number; total: number }) => {
      if (!signal.aborted && total > 0)
        setProgress(Math.min(100, Math.round((loaded / total) * 100)));
    };
    loadingTask.onPassword = (updatePassword: (password: string) => void, reason: number) => {
      if (signal.aborted) return;
      passwordCallback.current = updatePassword;
      setPasswordReason(reason);
    };
    void loadingTask.promise.catch(() => {});
    let disposeViewer: (() => void) | undefined;

    async function open(): Promise<void> {
      try {
        const { EventBus, PDFLinkService, PDFViewer, LinkTarget } =
          await import("pdfjs-dist/web/pdf_viewer.mjs");
        if (signal.aborted) return;
        const eventBus = new EventBus();
        const linkService = new PDFLinkService({ eventBus, externalLinkTarget: LinkTarget.BLANK });
        const options = {
          container: container!,
          viewer: viewerElement!,
          eventBus,
          linkService,
          annotationEditorMode: AnnotationEditorType.DISABLE,
          imageResourcesPath: "/assets/pdfjs/images/",
          maxCanvasPixels: 4 * 1024 * 1024,
          enableDetailCanvas: false,
          abortSignal: signal,
        };
        const viewer = new PDFViewer(options);
        linkService.setViewer(viewer);
        viewerApiRef.current = viewer;
        const resizeObserver = new ResizeObserver(() => {
          const preset = viewer.currentScaleValue;
          if (viewer.pagesCount > 0 && (preset === "page-width" || preset === "page-fit")) {
            viewer.currentScaleValue = preset;
          }
        });
        resizeObserver.observe(container!);
        disposeViewer = () => {
          viewerApiRef.current = null;
          resizeObserver.disconnect();
          for (const view of viewer.getCachedPageViews() as Set<PDFPageView>) view.destroy();
          viewer.setDocument(null);
          linkService.setDocument(null);
        };
        // PDFViewer retains an LRU cache by default. Release canvases beyond the visible pages
        // and their neighbors while keeping the page placeholders for scrolling.
        const releaseDistantPages = (): void => {
          const bounds = container!.getBoundingClientRect();
          const cached: Set<PDFPageView> = viewer.getCachedPageViews();
          const visible = [...cached].filter(({ div }) => {
            const rect = div.getBoundingClientRect();
            return rect.bottom > bounds.top && rect.top < bounds.bottom;
          });
          const pageNumbers = [
            viewer.currentPageNumber,
            ...visible.flatMap(({ id }) => (id === null ? [] : [id])),
          ];
          const first = Math.min(...pageNumbers) - 1;
          const last = Math.max(...pageNumbers) + 1;
          for (const view of cached) {
            if (view.id !== null && (view.id < first || view.id > last)) {
              view.destroy();
              view.outputScale = undefined;
            }
          }
        };
        eventBus.on(
          "pagesinit",
          () => {
            viewer.currentScaleValue = "page-width";
          },
          { signal },
        );
        eventBus.on(
          "scalechanging",
          (event: { scale: number; presetValue?: string }) => {
            setZoom({ scale: event.scale, presetValue: event.presetValue });
            // Unloaded pages use the first page as a placeholder. Recalculate their
            // canvas resolution after the actual page dimensions become available.
            for (let index = 0; index < viewer.pagesCount; index++) {
              const view: PDFPageView = viewer.getPageView(index);
              if (!view.pdfPage) view.outputScale = undefined;
            }
          },
          { signal },
        );
        eventBus.on("pagechanging", (event: { pageNumber: number }) => setPage(event.pageNumber), {
          signal,
        });
        eventBus.on("updateviewarea", releaseDistantPages, { signal });
        eventBus.on(
          "pagerendered",
          (event: { error?: unknown }) => {
            if (event.error) setFailed(true);
            else setReady(true);
            releaseDistantPages();
          },
          { signal },
        );
        const pdf = await loadingTask.promise;
        if (signal.aborted) return;
        setTotal(pdf.numPages);
        linkService.setDocument(pdf);
        viewer.setDocument(pdf);
        await viewer.pagesPromise;
      } catch {
        if (!signal.aborted) setFailed(true);
      }
    }
    void open();
    return () => {
      passwordCallback.current = null;
      disposeViewer?.();
      controller.abort();
      void loadingTask.destroy().catch(() => {});
    };
  }, [fileUrl, path, disableStream]);

  function fitPage(): void {
    const viewer = viewerApiRef.current;
    if (!viewer) return;
    const pageNumber = viewer.currentPageNumber;
    viewer.currentScaleValue = "page-fit";
    viewer.currentPageNumber = pageNumber;
  }

  const name = path.split("/").at(-1);
  return (
    <main className="flex h-dvh flex-col">
      <header className="flex min-h-12 shrink-0 items-center gap-3 bg-[#20382a] px-3 py-2">
        <Link
          to={directoryUrl(path.split("/").slice(0, -1).join("/"))}
          className="shrink-0 text-sm"
        >
          一覧へ
        </Link>
        <h1 className="min-w-0 flex-1 truncate text-sm font-semibold" title={name}>
          {name || "PDF"}
        </h1>
        {total > 0 && (
          <span className="shrink-0 text-xs tabular-nums">
            {page} / {total}
          </span>
        )}
        <div role="group" aria-label="PDFの表示倍率" className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            className="grid size-8 place-items-center rounded-md hover:bg-white/10 disabled:opacity-40"
            aria-label="縮小"
            title="縮小"
            disabled={!ready || (zoom?.scale ?? 0) <= 0.1}
            onClick={() => viewerApiRef.current?.decreaseScale()}
          >
            <Minus size={18} />
          </button>
          {zoom && (
            <span className="hidden min-w-10 text-center text-xs tabular-nums sm:block">
              {Math.round(zoom.scale * 100)}%
            </span>
          )}
          <button
            type="button"
            className="grid size-8 place-items-center rounded-md hover:bg-white/10 disabled:opacity-40"
            aria-label="拡大"
            title="拡大"
            disabled={!ready || (zoom?.scale ?? 0) >= 25}
            onClick={() => viewerApiRef.current?.increaseScale()}
          >
            <Plus size={18} />
          </button>
          <button
            type="button"
            className="grid size-8 place-items-center rounded-md hover:bg-white/10 disabled:opacity-40 aria-pressed:bg-white/15"
            aria-label="ページ全体を表示"
            title="ページ全体を表示"
            aria-pressed={zoom?.presetValue === "page-fit"}
            disabled={!ready}
            onClick={fitPage}
          >
            <Maximize size={18} />
          </button>
          <button
            type="button"
            className="grid size-8 place-items-center rounded-md hover:bg-white/10 disabled:opacity-40 aria-pressed:bg-white/15"
            aria-label="幅に合わせる"
            title="幅に合わせる"
            aria-pressed={zoom?.presetValue === "page-width"}
            disabled={!ready}
            onClick={() => {
              if (viewerApiRef.current) viewerApiRef.current.currentScaleValue = "page-width";
            }}
          >
            <MoveHorizontal size={18} />
          </button>
        </div>
        <a
          href={fileUrl}
          download={name}
          aria-label="PDFをダウンロード"
          className="grid size-8 shrink-0 place-items-center"
        >
          <Download size={18} />
        </a>
      </header>
      <div className="relative min-h-0 flex-1">
        <div ref={containerRef} className="absolute inset-0 overflow-auto bg-[#101713]">
          <div ref={viewerRef} className="pdfViewer" />
        </div>
        {(!ready || failed || !path) && (
          <div className="pointer-events-none absolute inset-x-0 top-0 flex justify-center p-4">
            {failed || !path ? (
              <p role="alert" className="rounded-lg bg-[#20382a] p-4 text-red-300">
                PDFを表示できませんでした。
              </p>
            ) : passwordReason !== null ? (
              <form
                className="pointer-events-auto flex w-full max-w-sm flex-col gap-3 rounded-lg bg-[#20382a] p-4 shadow-lg"
                onSubmit={(event) => {
                  event.preventDefault();
                  const password = new FormData(event.currentTarget).get("password");
                  if (typeof password !== "string") return;
                  passwordCallback.current?.(password);
                  passwordCallback.current = null;
                  setPasswordReason(null);
                }}
              >
                <label htmlFor="pdf-password" className="text-sm">
                  {passwordReason === PasswordResponses.INCORRECT_PASSWORD
                    ? "パスワードが正しくありません。"
                    : "PDFのパスワードを入力してください。"}
                </label>
                <input
                  id="pdf-password"
                  name="password"
                  type="password"
                  autoFocus
                  required
                  className="rounded-md border border-[#52685a] bg-[#101713] px-3 py-2"
                />
                <button
                  type="submit"
                  className="rounded-md bg-[#a5cf86] px-3 py-2 font-semibold text-[#182b19]"
                >
                  開く
                </button>
              </form>
            ) : (
              <div
                role="status"
                className="flex items-center gap-2 rounded-lg bg-[#20382a] p-4 shadow-lg"
              >
                <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
                PDFを読み込み中… {progress !== null && `${progress}%`}
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
