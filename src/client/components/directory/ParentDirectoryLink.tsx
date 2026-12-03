import { ArrowUp } from "lucide-react";
import { Link } from "react-router";
import { directoryUrl } from "./directoryUrl";

export function ParentDirectoryLink(props: { path: string }) {
  const { path } = props;

  const parentPath = path.split("/").slice(0, -1).join("/");
  return (
    <Link
      className="inline-flex size-9 shrink-0 items-center justify-center rounded-md bg-[#20382a] text-[#e4eee7] hover:bg-[#294735] focus-visible:outline-offset-1"
      aria-label="親ディレクトリへ戻る"
      title="親ディレクトリへ戻る"
      to={directoryUrl(parentPath)}
    >
      <ArrowUp className="size-4 shrink-0" aria-hidden="true" />
    </Link>
  );
}
