import { expect, it } from "vite-plus/test";
import { app } from "./app.ts";

it("serves the API greeting", async () => {
  const response = await app.request("/api/hello");

  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain("application/json");
  expect(await response.json()).toEqual({ message: "Hello from Hono!" });
});
