import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { AUTH_SIGN_IN_PATH, AUTH_SIGN_OUT_PATH, AUTHENTICATED_HEADER } from "@s/auth";
import { routes } from "./router";

function renderDirectory(url = "/"): ReturnType<typeof createMemoryRouter> {
  const router = createMemoryRouter(routes, { initialEntries: [url] });
  render(<RouterProvider router={router} />);
  return router;
}

describe("directory routes", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ entries: [] })));
    vi.stubGlobal("scrollTo", vi.fn());
  });

  afterEach(() => vi.unstubAllGlobals());

  it("opens the login form, resumes the requested folder, and logs out", async () => {
    const user = userEvent.setup();
    const path = "資料/子 # & +";
    let authenticated = false;
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      if (input === AUTH_SIGN_IN_PATH) {
        authenticated = JSON.parse(init?.body as string).password === "correct";
        return new Response(null, { status: authenticated ? 200 : 401 });
      }
      if (input === AUTH_SIGN_OUT_PATH) {
        authenticated = false;
        return new Response(null, { status: 200 });
      }
      return authenticated
        ? Response.json({ entries: [] }, { headers: { [AUTHENTICATED_HEADER]: "1" } })
        : new Response(null, { status: 401 });
    });
    const router = renderDirectory(`/?${new URLSearchParams({ path })}`);
    const username = await screen.findByRole("textbox", { name: "ユーザー名" });
    const password = screen.getByLabelText("パスワード");
    await user.type(username, "alice");
    await user.type(password, "incorrect");
    await user.click(screen.getByRole("button", { name: "ログイン" }));
    expect((await screen.findByRole("alert")).textContent).toContain("正しくありません");
    await user.clear(password);
    await user.type(password, "correct");
    await user.click(screen.getByRole("button", { name: "ログイン" }));
    expect(await screen.findByRole("heading", { name: `/${path}` })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "ログアウト" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "メニュー" }));
    expect(screen.getByRole("button", { name: "再読み込み" })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "ログアウト" }));
    expect(await screen.findByRole("heading", { name: "ログイン" })).toBeTruthy();
    expect(new URLSearchParams(router.state.location.search).get("path")).toBe(path);
  });

  it("loads the root and shows an empty directory", async () => {
    renderDirectory();
    expect(screen.getByRole("status").textContent).toContain("読み込み中");
    expect(await screen.findByText("空フォルダです")).toBeTruthy();
    expect(screen.queryAllByRole("region")).toHaveLength(0);
    expect(screen.queryAllByRole("heading", { name: /^(Directories|Files)/ })).toHaveLength(0);
    expect(screen.queryByRole("link", { name: "親ディレクトリへ戻る" })).toBeNull();
    expect(fetch).toHaveBeenCalledWith(
      "/api/directories?path=",
      expect.objectContaining({ method: "GET", signal: expect.any(AbortSignal) }),
    );
  });

  it("loads a directory directly from its URL without changing special characters", async () => {
    const path = "日本語/100% # & +.pdf";
    vi.mocked(fetch).mockResolvedValue(
      Response.json({
        entries: [
          {
            kind: "file",
            name: "book.pdf",
            path: `${path}/book.pdf`,
            format: "pdf",
            sizeBytes: 1250,
          },
        ],
      }),
    );
    renderDirectory(`/?${new URLSearchParams({ path })}`);
    expect(await screen.findByText("book.pdf")).toBeTruthy();
    expect(
      new URL(vi.mocked(fetch).mock.calls[0]![0] as string, "http://localhost").searchParams.get(
        "path",
      ),
    ).toBe(path);
    expect(screen.getByText(`/${path}`)).toBeTruthy();
  });

  it("navigates to children, shows pending state, and returns to the root", async () => {
    const user = userEvent.setup();
    vi.mocked(fetch).mockResolvedValueOnce(
      Response.json({ entries: [{ kind: "directory", name: "子 #", path: "子 #" }] }),
    );
    const router = renderDirectory();
    const child = await screen.findByRole("link", { name: "子 #/" });
    let resolve!: (response: Response) => void;
    vi.mocked(fetch).mockReturnValueOnce(
      new Promise((done) => {
        resolve = done;
      }),
    );
    await user.click(child);
    expect(screen.getByRole("main").getAttribute("aria-busy")).toBe("true");
    expect(screen.getByRole("link", { name: "子 #/" })).toBeTruthy();
    expect(screen.getByRole("status", { hidden: true }).classList).toContain(
      "animate-directory-loading",
    );
    resolve(Response.json({ entries: [] }));
    expect(await screen.findByText("/子 #")).toBeTruthy();
    expect(screen.queryByRole("status")).toBeNull();
    expect(new URLSearchParams(router.state.location.search).get("path")).toBe("子 #");
    await user.click(screen.getByRole("link", { name: "親ディレクトリへ戻る" }));
    await waitFor(() => expect(router.state.location.search).toBe(""));
    expect(await screen.findByText("/")).toBeTruthy();
  });

  it("navigates to a parent and back through history", async () => {
    const user = userEvent.setup();
    const path = "日本語 空白/子 # & +";
    vi.mocked(fetch).mockImplementation(async () =>
      Response.json({
        entries: [
          { kind: "directory", name: "次のフォルダ", path: `${path}/次のフォルダ` },
          {
            kind: "file",
            name: "book.pdf",
            path: `${path}/book.pdf`,
            format: "pdf",
            sizeBytes: 1250,
          },
        ],
      }),
    );
    const router = renderDirectory(`/?${new URLSearchParams({ path })}`);
    await screen.findByText(`/${path}`);
    await user.click(screen.getByRole("link", { name: "親ディレクトリへ戻る" }));
    await waitFor(() =>
      expect(new URLSearchParams(router.state.location.search).get("path")).toBe("日本語 空白"),
    );
    await router.navigate(-1);
    await waitFor(() =>
      expect(new URLSearchParams(router.state.location.search).get("path")).toBe(path),
    );
    expect(await screen.findByText(`/${path}`)).toBeTruthy();
  });

  it("filters only after typing pauses and restores all entries when cleared", async () => {
    vi.mocked(fetch).mockResolvedValue(
      Response.json({
        entries: [
          { kind: "file", name: "Book.pdf", path: "Book.pdf", format: "pdf", sizeBytes: 1250 },
          { kind: "file", name: "Notes.pdf", path: "Notes.pdf", format: "pdf", sizeBytes: 1250 },
        ],
      }),
    );
    renderDirectory();
    await screen.findByText("Notes.pdf");
    const search = screen.getByRole<HTMLInputElement>("searchbox");

    vi.useFakeTimers();
    try {
      fireEvent.change(search, { target: { value: "b" } });
      await act(() => vi.advanceTimersByTimeAsync(100));
      fireEvent.change(search, { target: { value: "book" } });
      await act(() => vi.advanceTimersByTimeAsync(100));
      expect(search.value).toBe("book");
      expect(screen.getByText("Notes.pdf")).toBeTruthy();

      await act(() => vi.advanceTimersByTimeAsync(50));
      expect(screen.getByText("Book.pdf")).toBeTruthy();
      expect(screen.queryByText("Notes.pdf")).toBeNull();

      fireEvent.change(search, { target: { value: "notes" } });
      fireEvent.change(search, { target: { value: "" } });
      expect(screen.getByText("Notes.pdf")).toBeTruthy();
      await act(() => vi.advanceTimersByTimeAsync(150));
      expect(screen.getByText("Book.pdf")).toBeTruthy();
      expect(fetch).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("clears the search on child, parent, and history navigation and matches names only", async () => {
    const user = userEvent.setup();
    vi.mocked(fetch).mockImplementation(async (input) => {
      const path = new URL(input as string, "http://localhost").searchParams.get("path");
      return Response.json({
        entries: path
          ? [
              {
                kind: "file",
                name: "Other.pdf",
                path: "Books/Other.pdf",
                format: "pdf",
                sizeBytes: 1250,
              },
            ]
          : [{ kind: "directory", name: "Books", path: "Books" }],
      });
    });
    const router = renderDirectory();
    const search = (): HTMLInputElement => screen.getByRole("searchbox") as HTMLInputElement;
    await screen.findByRole("link", { name: "Books/" });
    await user.type(search(), "book");
    expect(fetch).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole("link", { name: "Books/" }));
    await screen.findByText("Other.pdf");
    expect(search().value).toBe("");
    await user.type(search(), "book");
    expect(await screen.findByText("検索条件に一致する項目はありません。")).toBeTruthy();
    expect(screen.queryByText("Other.pdf")).toBeNull();
    await user.click(screen.getByRole("link", { name: "親ディレクトリへ戻る" }));
    await screen.findByRole("link", { name: "Books/" });
    expect(search().value).toBe("");
    await user.type(search(), "book");
    await router.navigate(-1);
    await screen.findByText("Other.pdf");
    expect(search().value).toBe("");
  });

  it.each([403, 404, 500])("shows an error for HTTP %i", async (status) => {
    vi.mocked(fetch).mockResolvedValue(new Response(null, { status }));
    renderDirectory("/?path=missing");
    expect((await screen.findByRole("alert")).textContent).toBe(
      "ディレクトリの取得に失敗しました。",
    );
  });

  it("shows an error for network failures", async () => {
    vi.mocked(fetch).mockRejectedValue(new TypeError("Network error"));
    renderDirectory();
    expect(await screen.findByRole("alert")).toBeTruthy();
  });
});
