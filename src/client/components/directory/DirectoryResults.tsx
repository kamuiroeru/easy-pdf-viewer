import { memo, useMemo } from "react";
import type { DirectoryEntry } from "@s/directory";
import { DirectoryList } from "./DirectoryList";
import { FileList } from "./FileList";

function normalizeSearch(value: string): string {
  return value
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, (character) => String.fromCharCode(character.charCodeAt(0) - 0x60));
}

export const DirectoryResults = memo(function DirectoryResults(props: {
  entries: DirectoryEntry[];
  query: string;
}) {
  const { entries, query } = props;

  const searchableEntries = useMemo(
    () => entries.map((entry) => ({ entry, searchName: normalizeSearch(entry.name) })),
    [entries],
  );
  const normalizedQuery = normalizeSearch(query);
  const matchingEntries = searchableEntries
    .filter(({ searchName }) => searchName.includes(normalizedQuery))
    .map(({ entry }) => entry);
  if (matchingEntries.length === 0) {
    return (
      <p className="mt-3 text-[#9eafa3]">
        {entries.length === 0 ? "空フォルダです" : "検索条件に一致する項目はありません。"}
      </p>
    );
  }

  const directories = matchingEntries.filter((entry) => entry.kind === "directory");
  const files = matchingEntries.filter((entry) => entry.kind === "file");

  return (
    <>
      {directories.length > 0 && <DirectoryList directories={directories} />}
      {files.length > 0 && <FileList files={files} />}
    </>
  );
});
