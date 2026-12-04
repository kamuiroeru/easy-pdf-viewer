import { basicAuth } from "hono/basic-auth";
import type { MiddlewareHandler } from "hono";

export function createBasicAuth(value: string): MiddlewareHandler {
  const users = value.split(",").map((entry) => {
    const separator = entry.indexOf(":");
    if (separator <= 0 || separator === entry.length - 1) {
      throw new Error("EPV_BASIC_AUTH_USER_PASS must contain comma-separated user:password pairs");
    }
    return { username: entry.slice(0, separator), password: entry.slice(separator + 1) };
  });

  const [first, ...rest] = users;
  return basicAuth({ ...first, realm: "Easy PDF Viewer" }, ...rest);
}
