import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vite-plus/test";
import { FileList } from "./FileList";

it("shows the file count and names", () => {
  render(
    <FileList
      files={[
        { kind: "file", name: "日本語.pdf", path: "日本語.pdf", format: "pdf", sizeBytes: 1250 },
      ]}
    />,
  );
  expect(screen.getByRole("region", { name: "Files 1" }).textContent).toContain("日本語.pdf");
});

it("links PDFs to the file API and loads their thumbnails", () => {
  render(
    <FileList
      files={[
        {
          kind: "file",
          name: "長い 日本語.PDF",
          path: "資料/長い 日本語.PDF",
          format: "pdf",
          sizeBytes: 1250,
        },
      ]}
    />,
  );
  const link = screen.getByRole("link");
  expect(link.getAttribute("href")).toBe(
    `/api/files?path=${encodeURIComponent("資料/長い 日本語.PDF")}`,
  );
  expect(link.getAttribute("target")).toBe("_blank");
  expect(link.textContent).toContain("長い 日本語");
  expect(link.querySelector("img")?.getAttribute("src")).toBe(
    `/api/thumbnails?path=${encodeURIComponent("資料/長い 日本語.PDF")}`,
  );
});

it("preserves the PDF link and name when the thumbnail fails", () => {
  render(
    <FileList
      files={[
        { kind: "file", name: "missing.pdf", path: "missing.pdf", format: "pdf", sizeBytes: 1250 },
      ]}
    />,
  );
  const link = screen.getByRole("link");
  const image = link.querySelector("img");
  if (!image) throw new Error("thumbnail missing");
  fireEvent.error(image);
  expect(link.querySelector("img")).toBeNull();
  expect(link.textContent).toContain("missing.pdf");
  expect(link.getAttribute("href")).toContain("/api/files?");
});

it("loads images from the file API without requesting WebM videos", () => {
  render(
    <FileList
      files={[
        { kind: "file", name: "画像.png", path: "画像.png", format: "png", sizeBytes: 1250 },
        { kind: "file", name: "動画.webm", path: "動画.webm", format: "webm", sizeBytes: 1250 },
      ]}
    />,
  );
  const images = document.querySelectorAll("img");
  expect(images).toHaveLength(1);
  expect(images[0]?.getAttribute("src")).toBe(`/api/files?path=${encodeURIComponent("画像.png")}`);
  expect(document.querySelector("video")).toBeNull();
  expect(document.querySelector('[src*="%E5%8B%95%E7%94%BB.webm"]')).toBeNull();
});

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement): void {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement): void {
    this.removeAttribute("open");
    fireEvent(this, new Event("close"));
  };
});

it.each(["gif", "png", "jpeg", "webp"] as const)("opens and closes a %s image", (format) => {
  render(
    <FileList
      files={[
        {
          kind: "file",
          name: `画像.${format}`,
          path: `資料/画像.${format}`,
          format,
          sizeBytes: 1250,
        },
      ]}
    />,
  );
  expect(screen.getByRole("button", { name: `画像.${format}` }).textContent).toBe("");
  fireEvent.click(screen.getByRole("button", { name: `画像.${format}` }));
  const dialog = screen.getByRole("dialog", { name: `画像.${format}` });
  expect(dialog.querySelector("img")?.getAttribute("src")).toBe(
    `/api/files?path=${encodeURIComponent(`資料/画像.${format}`)}`,
  );
  fireEvent.click(screen.getByRole("button", { name: "閉じる" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByRole("button", { name: `画像.${format}` })).toBeTruthy();
});

it("loads a video only while its viewer is open and closes on the dialog close event", () => {
  render(
    <FileList
      files={[
        { kind: "file", name: "動画.webm", path: "動画.webm", format: "webm", sizeBytes: 1250 },
      ]}
    />,
  );
  expect(document.querySelector("video")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "動画.webm" }));
  const dialog = screen.getByRole("dialog");
  const video = dialog.querySelector("video");
  expect(video?.getAttribute("src")).toBe(`/api/files?path=${encodeURIComponent("動画.webm")}`);
  expect(video?.controls).toBe(true);
  fireEvent(dialog, new Event("close"));
  expect(document.querySelector("video")).toBeNull();
});

it("navigates media in list order, skipping PDFs and stopping at both ends", () => {
  render(
    <FileList
      files={[
        { kind: "file", name: "a.png", path: "a.png", format: "png", sizeBytes: 1250 },
        { kind: "file", name: "b.pdf", path: "b.pdf", format: "pdf", sizeBytes: 1250 },
        { kind: "file", name: "c.webm", path: "c.webm", format: "webm", sizeBytes: 1250 },
        { kind: "file", name: "d.webm", path: "d.webm", format: "webm", sizeBytes: 1250 },
        { kind: "file", name: "e.gif", path: "e.gif", format: "gif", sizeBytes: 1250 },
      ]}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "a.png" }));
  const previous = screen.getByRole("button", { name: "前のメディア" }) as HTMLButtonElement;
  const next = screen.getByRole("button", { name: "次のメディア" }) as HTMLButtonElement;
  expect(previous.disabled).toBe(true);
  fireEvent.click(next);
  expect(screen.getByRole("dialog", { name: "c.webm" })).toBeTruthy();
  const video = document.querySelector("video");
  fireEvent.click(next);
  expect(video?.isConnected).toBe(false);
  expect(document.querySelector("video")?.getAttribute("src")).toContain("d.webm");
  fireEvent.click(next);
  expect(screen.getByRole("dialog", { name: "e.gif" })).toBeTruthy();
  expect(next.disabled).toBe(true);
  fireEvent.click(previous);
  expect(screen.getByRole("dialog", { name: "d.webm" })).toBeTruthy();
});

it("navigates images on horizontal swipes and closes on a downward swipe", () => {
  render(
    <FileList
      files={[
        { kind: "file", name: "a.png", path: "a.png", format: "png", sizeBytes: 1250 },
        { kind: "file", name: "b.png", path: "b.png", format: "png", sizeBytes: 1250 },
      ]}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "a.png" }));

  function swipe(dx: number, dy: number): void {
    const image = screen.getByRole("img", { name: /^[ab]\.png$/ });
    fireEvent.touchStart(image, { touches: [{ clientX: 100, clientY: 100 }] });
    fireEvent.touchEnd(image, {
      touches: [],
      changedTouches: [{ clientX: 100 + dx, clientY: 100 + dy }],
    });
  }

  swipe(0, 0);
  swipe(-8, 0);
  swipe(0, 47);
  swipe(-60, -80);
  swipe(60, 60);
  swipe(80, 0);
  expect(screen.getByRole("dialog", { name: "a.png" })).toBeTruthy();
  swipe(-80, 0);
  expect(screen.getByRole("dialog", { name: "b.png" })).toBeTruthy();
  swipe(80, 0);
  expect(screen.getByRole("dialog", { name: "a.png" })).toBeTruthy();
  swipe(-60, 80);
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("navigates at the image edges and toggles controls in the center", () => {
  render(
    <FileList
      files={[
        { kind: "file", name: "a.png", path: "a.png", format: "png", sizeBytes: 1 },
        { kind: "file", name: "b.png", path: "b.png", format: "png", sizeBytes: 1 },
      ]}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "a.png" }));
  const area = screen.getByRole("img", { name: "a.png" }).parentElement;
  if (!area) throw new Error("image area missing");
  area.getBoundingClientRect = () => ({ left: 100, width: 500 }) as DOMRect;
  fireEvent.click(area, { clientX: 350 });
  expect(
    screen.getByRole("button", { name: "閉じる" }).parentElement?.classList.contains("hidden"),
  ).toBe(true);
  fireEvent.click(area, { clientX: 550 });
  expect(screen.getByRole("dialog", { name: "b.png" })).toBeTruthy();
  fireEvent.click(area, { clientX: 150 });
  expect(screen.getByRole("dialog", { name: "a.png" })).toBeTruthy();
  fireEvent.click(area, { clientX: 350 });
  expect(
    screen.getByRole("button", { name: "閉じる" }).parentElement?.classList.contains("hidden"),
  ).toBe(false);
});

it("ignores a synthetic click after a long touch", () => {
  const now = vi.spyOn(Date, "now");
  try {
    now.mockReturnValue(1000);
    render(
      <FileList
        files={[{ kind: "file", name: "a.png", path: "a.png", format: "png", sizeBytes: 1 }]}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "a.png" }));
    const area = screen.getByRole("img", { name: "a.png" }).parentElement;
    if (!area) throw new Error("image area missing");
    area.getBoundingClientRect = () => ({ left: 0, width: 500 }) as DOMRect;
    const header = screen.getByRole("button", { name: "閉じる" }).parentElement;
    fireEvent.touchStart(area, { touches: [{ clientX: 250, clientY: 100 }] });
    now.mockReturnValue(2000);
    fireEvent.touchEnd(area, { touches: [], changedTouches: [{ clientX: 250, clientY: 100 }] });
    expect(header?.classList.contains("hidden")).toBe(true);
    fireEvent.click(area, { clientX: 250 });
    expect(header?.classList.contains("hidden")).toBe(true);
    now.mockReturnValue(2701);
    fireEvent.click(area, { clientX: 250 });
    expect(header?.classList.contains("hidden")).toBe(false);
  } finally {
    now.mockRestore();
  }
});

it("preloads the two nearest images on each side and reuses them when navigating", () => {
  const images = Array.from({ length: 7 }, (_, index) => {
    const name = `${index + 1}.png`;
    return { kind: "file", name, path: name, format: "png", sizeBytes: 1250 } as const;
  });
  render(
    <FileList
      files={[
        ...images.slice(0, 2),
        { kind: "file", name: "video.webm", path: "video.webm", format: "webm", sizeBytes: 1250 },
        ...images.slice(2, 4),
        { kind: "file", name: "book.pdf", path: "book.pdf", format: "pdf", sizeBytes: 1250 },
        ...images.slice(4),
      ]}
    />,
  );
  expect(document.querySelectorAll("img[hidden]")).toHaveLength(0);

  fireEvent.click(screen.getByRole("button", { name: "4.png" }));
  const dialog = screen.getByRole("dialog", { name: "4.png" });
  const preloadedPaths = (): (string | null)[] =>
    Array.from(dialog.querySelectorAll("img[hidden]"), (image) => image.getAttribute("src"));
  expect(preloadedPaths()).toEqual([
    "/api/files?path=3.png",
    "/api/files?path=2.png",
    "/api/files?path=5.png",
    "/api/files?path=6.png",
  ]);
  const preloadedNext = dialog.querySelector('img[src="/api/files?path=5.png"]');
  expect(preloadedNext?.getAttribute("loading")).toBe("eager");
  expect(preloadedNext?.getAttribute("fetchpriority")).toBe("low");

  fireEvent.click(screen.getByRole("button", { name: "次のメディア" }));
  expect(screen.getByRole("img", { name: "5.png" })).toBe(preloadedNext);
  expect(preloadedPaths()).toEqual([
    "/api/files?path=4.png",
    "/api/files?path=3.png",
    "/api/files?path=6.png",
    "/api/files?path=7.png",
  ]);
  fireEvent.click(screen.getByRole("button", { name: "閉じる" }));
  expect(document.querySelectorAll("img[hidden]")).toHaveLength(0);
});
