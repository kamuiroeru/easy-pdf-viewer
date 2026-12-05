import { LogOut, Menu, RotateCw } from "lucide-react";
import { useDeferredValue, useEffect, useId, useRef, useState } from "react";
import { Link, ScrollRestoration, useFetcher, useLoaderData, useNavigation } from "react-router";
import type { logoutAction } from "./auth";
import type { directoryLoader } from "./router";
import { DirectoryHeader } from "@fe/components/directory/DirectoryHeader";
import { DirectoryResults } from "@fe/components/directory/DirectoryResults";
import { ParentDirectoryLink } from "@fe/components/directory/ParentDirectoryLink";

const SEARCH_DELAY_MS = 150;

export function DirectoryLoading(props: { delayed?: boolean }) {
  const { delayed } = props;
  return (
    <p className={delayed ? "animate-directory-loading" : undefined} role="status">
      ディレクトリを読み込み中…
    </p>
  );
}

export function DirectoryError() {
  return (
    <main className="p-6 text-left">
      <p role="alert">ディレクトリの取得に失敗しました。</p>
      <Link to="/">ルートへ戻る</Link>
    </main>
  );
}

export default function App() {
  const data = useLoaderData<typeof directoryLoader>();
  return (
    <>
      <ScrollRestoration
        getKey={(location) => `directory:${new URLSearchParams(location.search).get("path") ?? ""}`}
      />
      <Directory key={data.path} {...data} />
    </>
  );
}

function Directory(props: Awaited<ReturnType<typeof directoryLoader>>) {
  const { path, entries, authenticated } = props;
  const navigation = useNavigation();
  const logout = useFetcher<typeof logoutAction>();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuId = useId();
  const menuRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const [query, setQuery] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const deferredQuery = useDeferredValue(searchQuery);

  useEffect(() => {
    if (!isMenuOpen) return;

    function closeOnOutsidePress(event: PointerEvent): void {
      if (event.target instanceof Node && !menuRef.current?.contains(event.target)) {
        setIsMenuOpen(false);
      }
    }

    document.addEventListener("pointerdown", closeOnOutsidePress);
    return () => document.removeEventListener("pointerdown", closeOnOutsidePress);
  }, [isMenuOpen]);

  useEffect(() => {
    if (query === searchQuery) return;
    const timer = window.setTimeout(() => setSearchQuery(query), SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [query, searchQuery]);

  function handleQueryChange(value: string): void {
    setQuery(value);
    if (value === "") setSearchQuery("");
  }

  return (
    <main
      className="px-2 pb-[calc(8px+env(safe-area-inset-bottom,0px))] sm:px-3"
      aria-busy={navigation.state !== "idle"}
    >
      <DirectoryHeader
        path={path}
        query={query}
        onQueryChange={handleQueryChange}
        actions={
          authenticated && (
            <div
              ref={menuRef}
              className="relative shrink-0"
              onBlur={(event) => {
                if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
                  setIsMenuOpen(false);
                }
              }}
              onKeyDown={(event) => {
                if (event.key !== "Escape" || !isMenuOpen) return;
                event.preventDefault();
                setIsMenuOpen(false);
                menuButtonRef.current?.focus();
              }}
            >
              <button
                ref={menuButtonRef}
                type="button"
                aria-label="メニュー"
                aria-expanded={isMenuOpen}
                aria-controls={menuId}
                className="grid size-11 cursor-pointer place-items-center rounded-md text-[#c0d0c2] hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[#c3f5a0] aria-expanded:bg-white/10"
                onClick={() => setIsMenuOpen((open) => !open)}
              >
                <Menu className="size-5" aria-hidden="true" />
              </button>
              <div
                id={menuId}
                hidden={!isMenuOpen}
                className="absolute top-full right-0 mt-1 w-44 rounded-lg border border-[#52685a] bg-[#1a2a21] p-1.5 shadow-lg"
              >
                <logout.Form method="post" action={`/logout?${new URLSearchParams({ path })}`}>
                  <button
                    type="submit"
                    disabled={logout.state !== "idle"}
                    className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-md px-3 text-sm text-red-300 focus-visible:outline-2 focus-visible:outline-[#c3f5a0] enabled:hover:bg-white/10 disabled:cursor-wait disabled:opacity-70"
                  >
                    <LogOut className="size-4 shrink-0" aria-hidden="true" />
                    {logout.state === "idle" ? "ログアウト" : "ログアウト中…"}
                  </button>
                </logout.Form>
                <hr className="mx-2 my-1.5 border-[#52685a]" />
                <button
                  type="button"
                  disabled={logout.state !== "idle"}
                  className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-md px-3 text-sm focus-visible:outline-2 focus-visible:outline-[#c3f5a0] enabled:hover:bg-white/10 disabled:cursor-wait disabled:opacity-70"
                  onClick={() => window.location.reload()}
                >
                  <RotateCw className="size-4 shrink-0" aria-hidden="true" />
                  再読み込み
                </button>
              </div>
            </div>
          )
        }
      />
      {logout.data && (
        <p role="alert" className="text-sm text-[#ffc3b9]">
          {logout.data.message}
        </p>
      )}
      {navigation.state !== "idle" && <DirectoryLoading key={navigation.location.key} delayed />}
      <div className="mb-20" aria-busy={query !== deferredQuery}>
        <DirectoryResults entries={entries} query={deferredQuery} />
      </div>
      {path && <ParentDirectoryLink path={path} />}
    </main>
  );
}
