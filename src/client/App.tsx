import { useDeferredValue, useEffect, useState } from "react";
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
  const [query, setQuery] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const deferredQuery = useDeferredValue(searchQuery);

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
            <logout.Form
              method="post"
              action={`/logout?${new URLSearchParams({ path })}`}
              className="shrink-0"
            >
              <button
                type="submit"
                disabled={logout.state !== "idle"}
                className="min-h-11 cursor-pointer rounded-md px-2 text-xs text-[#c0d0c2] focus-visible:outline-2 focus-visible:outline-[#c3f5a0] enabled:hover:bg-white/10 disabled:cursor-wait disabled:opacity-70"
              >
                {logout.state === "idle" ? "ログアウト" : "ログアウト中…"}
              </button>
            </logout.Form>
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
