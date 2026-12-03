import { useDeferredValue, useEffect, useState } from "react";
import { Link, ScrollRestoration, useLoaderData, useNavigation } from "react-router";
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
  const { path, entries } = props;
  const navigation = useNavigation();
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
      <DirectoryHeader path={path} query={query} onQueryChange={handleQueryChange} />
      {navigation.state !== "idle" && <DirectoryLoading key={navigation.location.key} delayed />}
      <div className={path ? "mb-20" : undefined} aria-busy={query !== deferredQuery}>
        <DirectoryResults entries={entries} query={deferredQuery} />
      </div>
      {path && <ParentDirectoryLink path={path} />}
    </main>
  );
}
