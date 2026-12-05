export const AUTH_SIGN_IN_PATH = "/api/auth/sign-in/username";
export const AUTH_SIGN_OUT_PATH = "/api/auth/sign-out";
export const AUTHENTICATED_HEADER = "X-EPV-Authenticated";

export function loginUrl(path: string): string {
  return path ? `/login?${new URLSearchParams({ path }).toString()}` : "/login";
}
