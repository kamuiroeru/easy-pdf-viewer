import { act, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vite-plus/test";
import type { DirectoryEntry } from "@s/directory";
import { useLazyPreviews } from "./useLazyPreviews";

const files = [
  { kind: "file", name: "book.pdf", path: "book.pdf", format: "pdf" },
  { kind: "file", name: "photo.png", path: "photo.png", format: "png" },
] satisfies DirectoryEntry[];

function PreviewList() {
  const { listRef, shouldLoadPreview, imageLoading } = useLazyPreviews(files);
  return (
    <ul ref={listRef}>
      {files.map(({ path }) => {
        const load = shouldLoadPreview(path);
        return (
          <li key={path} data-preview-path={load ? undefined : path}>
            {load && <img src={`/${path}.jpg`} alt="" loading={imageLoading} />}
          </li>
        );
      })}
    </ul>
  );
}

afterEach(() => vi.unstubAllGlobals());

it("requests each preview only after it enters the viewport", () => {
  const observe = vi.fn<(target: Element) => void>();
  const unobserve = vi.fn<(target: Element) => void>();
  const disconnect = vi.fn();
  type Entry = Pick<IntersectionObserverEntry, "target" | "isIntersecting" | "intersectionRatio">;
  let notify: (entry: Entry) => void;
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe = observe;
      unobserve = unobserve;
      disconnect = disconnect;

      constructor(callback: (entries: Entry[]) => void) {
        notify = (entry) => callback([entry]);
      }
    },
  );

  const { container, unmount } = render(<PreviewList />);
  const [thumbnail, photo] = observe.mock.calls.map(([target]) => target);
  if (!thumbnail || !photo) throw new Error("preview frames were not observed");

  expect(container.querySelectorAll("img")).toHaveLength(0);
  act(() => notify({ target: thumbnail, isIntersecting: true, intersectionRatio: 0 }));
  expect(container.querySelectorAll("img")).toHaveLength(0);

  act(() => notify({ target: thumbnail, isIntersecting: true, intersectionRatio: 0.5 }));
  expect(thumbnail.querySelector("img")?.getAttribute("src")).toBe("/book.pdf.jpg");
  expect(unobserve).toHaveBeenCalledWith(thumbnail);
  expect(photo.querySelector("img")).toBeNull();

  act(() => notify({ target: photo, isIntersecting: true, intersectionRatio: 0.5 }));
  expect(photo.querySelector("img")?.getAttribute("src")).toBe("/photo.png.jpg");
  expect(thumbnail.querySelector("img")).toBeTruthy();
  unmount();
  expect(disconnect).toHaveBeenCalledOnce();
});

it("uses native lazy loading when IntersectionObserver is unavailable", () => {
  vi.stubGlobal("IntersectionObserver", undefined);
  const { container } = render(<PreviewList />);
  expect(container.querySelectorAll('img[loading="lazy"]')).toHaveLength(files.length);
});
