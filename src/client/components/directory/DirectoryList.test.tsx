import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it } from "vite-plus/test";
import { DirectoryList } from "./DirectoryList";

it("shows folder counts and encoded navigation links", () => {
  const path = "日本語/子 # & +";
  render(
    <MemoryRouter>
      <DirectoryList directories={[{ kind: "directory", name: "子 # & +", path }]} />
    </MemoryRouter>,
  );
  expect(screen.getByRole("region", { name: "Directories 1" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "子 # & +/" }).getAttribute("href")).toBe(
    `/?${new URLSearchParams({ path })}`,
  );
});
