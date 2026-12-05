type QueryValue = string | string[] | undefined;

export function directoryPathQuery(value: QueryValue): string | null {
  return Array.isArray(value) ? null : (value ?? "");
}

export function filePathQuery(value: QueryValue): string | null {
  return typeof value === "string" && value !== "" ? value : null;
}

export function thumbnailPathQuery(value: QueryValue): string | null {
  if (typeof value !== "string" || !/\.pdf$/i.test(value)) return null;
  return value.replace(/\.pdf$/i, ".jpg");
}
