import type { LoaderFunctionArgs, RouteObject } from "react-router";
import { replace } from "react-router";
import { AUTHENTICATED_HEADER, loginUrl } from "@s/auth";
import type { DirectoryResponse } from "./api";
import { api } from "./api";
import App, { DirectoryError, DirectoryLoading } from "./App";
import { loginAction, logoutAction } from "./auth";
import { Login } from "./Login";

export async function directoryLoader({
  request,
}: LoaderFunctionArgs): Promise<DirectoryResponse & { path: string; authenticated: boolean }> {
  const path = new URL(request.url).searchParams.get("path") ?? "";
  const response = await api.api.directories.$get(
    { query: { path } },
    { init: { signal: request.signal } },
  );
  if (response.status === 401) throw replace(loginUrl(path));
  if (!response.ok) {
    throw new Response(null, { status: response.status });
  }
  return {
    path,
    ...(await response.json()),
    authenticated: response.headers.has(AUTHENTICATED_HEADER),
  };
}

export const routes: RouteObject[] = [
  {
    path: "/",
    loader: directoryLoader,
    Component: App,
    HydrateFallback: DirectoryLoading,
    ErrorBoundary: DirectoryError,
  },
  { path: "/pdf", lazy: () => import("./PdfViewer") },
  { path: "/login", Component: Login, action: loginAction },
  { path: "/logout", action: logoutAction },
];
