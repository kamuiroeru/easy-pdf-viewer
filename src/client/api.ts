import { hc } from "hono/client";
import type { InferResponseType } from "hono/client";
import type { ApiRoutesType } from "@be/apiRoutes.ts";

export const api = hc<ApiRoutesType>("/");

export type HelloResponse = InferResponseType<typeof api.api.hello.$get, 200>;
export type DirectoryResponse = InferResponseType<typeof api.api.directories.$get, 200>;
export type DirectoryErrorResponse = Exclude<
  InferResponseType<typeof api.api.directories.$get>,
  DirectoryResponse
>;
