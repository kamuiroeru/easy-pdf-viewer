import { readFileSync } from "node:fs";
import { hashPassword } from "better-auth/crypto";
import { PASSWORD_WHITESPACE, PASSWORD_WHITESPACE_MESSAGE } from "../src/shared/auth.ts";

if (process.stdin.isTTY) {
  console.error(
    "パスワードを標準入力に渡してください。手順は docs/development.md を参照してください。",
  );
  process.exit(1);
}

const password = readFileSync(0, "utf8");
if (PASSWORD_WHITESPACE.test(password)) {
  console.error(PASSWORD_WHITESPACE_MESSAGE);
  process.exit(1);
}
if (password.length < 8 || password.length > 128) {
  console.error("パスワードは8〜128文字で指定してください。");
  process.exit(1);
}

console.log(await hashPassword(password));
