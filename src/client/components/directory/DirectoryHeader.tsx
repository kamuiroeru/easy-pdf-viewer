import { ArrowUpToLine } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

export function DirectoryHeader(props: {
  path: string;
  query: string;
  onQueryChange: (query: string) => void;
  actions?: ReactNode;
}) {
  const { path, query, onQueryChange, actions } = props;
  const [isScrolled, setIsScrolled] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const updateScrollState = (): void => setIsScrolled(window.scrollY > 0);
    updateScrollState();
    window.addEventListener("scroll", updateScrollState, { passive: true });
    return () => window.removeEventListener("scroll", updateScrollState);
  }, []);

  return (
    <>
      <header
        className="sticky top-0 z-10 -mx-2 flex items-center justify-between gap-2 bg-[#101713] px-2 py-1 after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-2 after:bg-linear-to-b after:from-black/55 after:to-transparent data-[scrolled=false]:after:hidden sm:-mx-3 sm:px-3"
        data-scrolled={isScrolled}
      >
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="min-w-0 text-xs leading-normal font-semibold [overflow-wrap:anywhere]"
        >
          /{path}
        </h1>
        {actions}
      </header>
      <button
        className="directory-action scroll-to-top right-[calc(16px+env(safe-area-inset-right,0px))] cursor-pointer"
        type="button"
        inert={!isScrolled}
        onClick={() => {
          headingRef.current?.focus({ preventScroll: true });
          window.scrollTo({ top: 0 });
        }}
      >
        <ArrowUpToLine className="size-4 shrink-0" aria-hidden="true" />
        <span>先頭へ</span>
      </button>
      <input
        className="block w-full min-w-0 rounded-md border border-[#52685a] bg-[#20382a] px-2 py-1 text-base text-[#e4eee7] focus-visible:outline-2 focus-visible:outline-[#a5cf86]"
        aria-label="フォルダ名・ファイル名を検索"
        type="search"
        placeholder="検索"
        value={query}
        onChange={(event) => onQueryChange(event.target.value)}
      />
    </>
  );
}
