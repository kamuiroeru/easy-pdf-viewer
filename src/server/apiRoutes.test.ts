import { expect, it } from "vite-plus/test";
import { apiRoutes } from "./apiRoutes.ts";

it("serves the API greeting", async () => {
  const response = await apiRoutes.request("/api/hello");

  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain("application/json");
  expect(await response.json()).toEqual({ message: "Hello from Hono!" });
});
