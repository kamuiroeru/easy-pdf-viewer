export const AUTH_SIGN_IN_PATH = "/api/auth/sign-in/username";
export const AUTH_SIGN_OUT_PATH = "/api/auth/sign-out";
export const AUTHENTICATED_HEADER = "X-EPV-Authenticated";
export const PASSWORD_WHITESPACE = /[\s\p{White_Space}]/u;
export const PASSWORD_WHITESPACE_MESSAGE = "パスワードに空白文字は使えません。";

export function loginUrl(path: string): string {
  return path ? `/login?${new URLSearchParams({ path }).toString()}` : "/login";
}
