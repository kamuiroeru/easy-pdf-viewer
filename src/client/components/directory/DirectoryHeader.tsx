import { ParentDirectoryLink } from "./ParentDirectoryLink";

export function DirectoryHeader(props: {
  path: string;
  query: string;
  onQueryChange: (query: string) => void;
}) {
  const { path, query, onQueryChange } = props;

  return (
    <header className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-[#2a3930] pb-2">
      <div className="flex min-w-0 flex-[1_1_10rem] items-center gap-2">
        {path && <ParentDirectoryLink path={path} />}
        <h1 className="min-w-0 text-sm font-medium [overflow-wrap:anywhere]">/{path}</h1>
      </div>
      <input
        className="min-w-0 flex-[1_1_8rem] rounded-md border border-[#52685a] bg-[#20382a] px-2 py-1 text-base text-[#e4eee7] focus-visible:outline-2 focus-visible:outline-[#a5cf86] sm:grow-0 sm:basis-48"
        aria-label="フォルダ名・ファイル名を検索"
        type="search"
        placeholder="検索"
        value={query}
        onChange={(event) => onQueryChange(event.target.value)}
      />
    </header>
  );
}
