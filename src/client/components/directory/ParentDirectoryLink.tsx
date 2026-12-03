import { ArrowUp } from "lucide-react";
import { Link } from "react-router";
import { directoryUrl } from "./directoryUrl";

export function ParentDirectoryLink(props: { path: string }) {
  const { path } = props;

  const parentPath = path.split("/").slice(0, -1).join("/");
  return (
    <Link
      className="directory-action left-[calc(16px+env(safe-area-inset-left,0px))]"
      aria-label="親ディレクトリへ戻る"
      to={directoryUrl(parentPath)}
    >
      <ArrowUp className="size-4 shrink-0" aria-hidden="true" />
      <span>親へ戻る</span>
    </Link>
  );
}
