import { useEffect, useRef, useState, type RefObject } from "react";
import type { DirectoryEntry } from "@s/directory";

export function useLazyPreviews(files: readonly DirectoryEntry[]): {
  listRef: RefObject<HTMLUListElement | null>;
  shouldLoadPreview: (path: string) => boolean;
  imageLoading: "lazy" | undefined;
} {
  const listRef = useRef<HTMLUListElement>(null);
  const [requestedPreviews, setRequestedPreviews] = useState<ReadonlySet<string>>(() => new Set());
  const supportsObserver = typeof IntersectionObserver !== "undefined";

  useEffect(() => {
    if (!supportsObserver || !listRef.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const paths: string[] = [];
        for (const { target, isIntersecting, intersectionRatio } of entries) {
          const path = target.getAttribute("data-preview-path");
          if (path === null || !isIntersecting || intersectionRatio === 0) continue;
          observer.unobserve(target);
          paths.push(path);
        }
        if (paths.length > 0) {
          setRequestedPreviews((previous) => new Set([...previous, ...paths]));
        }
      },
      { threshold: Number.EPSILON },
    );

    for (const preview of listRef.current.querySelectorAll("[data-preview-path]")) {
      observer.observe(preview);
    }
    return () => observer.disconnect();
  }, [files, supportsObserver]);

  return {
    listRef,
    shouldLoadPreview: (path) => !supportsObserver || requestedPreviews.has(path),
    imageLoading: supportsObserver ? undefined : "lazy",
  };
}
