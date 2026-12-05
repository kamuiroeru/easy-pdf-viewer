import { extname } from "node:path";
import { FILE_FORMAT, type FileFormat } from "@s/directory.ts";

const fileFormats: ReadonlyMap<string, FileFormat> = new Map([
  [".pdf", FILE_FORMAT.PDF],
  [".gif", FILE_FORMAT.GIF],
  [".webm", FILE_FORMAT.WEBM],
  [".png", FILE_FORMAT.PNG],
  [".jpg", FILE_FORMAT.JPEG],
  [".jpeg", FILE_FORMAT.JPEG],
  [".webp", FILE_FORMAT.WEBP],
]);

const contentTypes = {
  [FILE_FORMAT.PDF]: "application/pdf",
  [FILE_FORMAT.GIF]: "image/gif",
  [FILE_FORMAT.WEBM]: "video/webm",
  [FILE_FORMAT.PNG]: "image/png",
  [FILE_FORMAT.JPEG]: "image/jpeg",
  [FILE_FORMAT.WEBP]: "image/webp",
} satisfies Record<FileFormat, string>;

export function fileFormat(path: string): FileFormat | undefined {
  return fileFormats.get(extname(path).toLowerCase());
}

export function fileContentType(path: string, resolvedPath: string): string | undefined {
  const format = fileFormat(path);
  // Validate the real target too, so aliases cannot expose unsupported files.
  if (format && fileFormat(resolvedPath)) return contentTypes[format];
}
