import { Folder } from "lucide-react";
import { Link } from "react-router";
import { directoryUrl } from "./directoryUrl";
import type { DirectoryEntry } from "@s/directory";

export function DirectoryList(props: { directories: DirectoryEntry[]; hasQuery: boolean }) {
  const { directories, hasQuery } = props;

  return (
    <section className="mt-3" aria-labelledby="directories-heading">
      <h2 className="mb-1 text-sm leading-normal font-semibold" id="directories-heading">
        Directories{" "}
        <span className="ml-1 text-xs leading-normal font-normal text-[#9eafa3]">
          {directories.length}
        </span>
      </h2>
      {directories.length === 0 ? (
        <p className="text-[#9eafa3]">
          {hasQuery ? "一致するフォルダはありません。" : "フォルダはありません。"}
        </p>
      ) : (
        <ul className="grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,10rem),1fr))] gap-1.5 p-0">
          {directories.map((entry) => (
            <li className="min-w-0" key={entry.path}>
              <Link
                className="flex h-full min-h-9 items-center gap-2 rounded-lg bg-[#a5cf86] px-2 py-1.5 text-xs leading-normal font-semibold [overflow-wrap:anywhere] text-[#182b19] hover:bg-[#b4df94]"
                to={directoryUrl(entry.path)}
              >
                <Folder className="size-4 shrink-0" aria-hidden="true" strokeWidth="1.5" />
                <span className="min-w-0">{entry.name}/</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
