import { FileText } from "lucide-react";
import { Form, useActionData, useNavigation } from "react-router";
import type { loginAction } from "./auth";

const fieldClassName =
  "mt-1.5 block min-h-12 w-full rounded-lg border border-[#52685a] bg-[#101713] px-3 text-base text-[#edf3ef] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c3f5a0]";

export function Login() {
  const error = useActionData<typeof loginAction>();
  const navigation = useNavigation();
  const pending = navigation.state !== "idle";

  return (
    <main className="grid min-h-svh place-items-center px-4 py-8">
      <section
        aria-labelledby="login-title"
        className="w-full max-w-sm rounded-2xl border border-[#40584a] bg-[#19251d] p-6 sm:p-8"
      >
        <div className="mb-6">
          <div className="mb-2 flex items-center gap-2 text-sm text-[#c0d0c2]">
            <FileText aria-hidden="true" className="size-4" />
            Easy PDF Viewer
          </div>
          <h1 id="login-title" className="text-2xl font-semibold">
            ログイン
          </h1>
        </div>
        <Form method="post" className="grid gap-4" aria-busy={pending}>
          <label className="block text-sm font-medium">
            ユーザー名
            <input
              name="username"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              required
              className={fieldClassName}
            />
          </label>
          <div>
            <label htmlFor="login-password" className="block text-sm font-medium">
              パスワード
            </label>
            <input
              id="login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              aria-describedby="login-password-hint"
              required
              className={fieldClassName}
            />
            <p id="login-password-hint" className="mt-1.5 text-sm text-[#c0d0c2]">
              スペースやタブは使えません。
            </p>
          </div>
          {error && (
            <p role="alert" className="text-sm text-[#ffc3b9]">
              {error.message}
            </p>
          )}
          <button
            type="submit"
            disabled={pending}
            className="mt-1 min-h-12 cursor-pointer rounded-lg bg-[#c3f5a0] px-4 font-semibold text-[#182b19] outline-offset-4 focus-visible:outline-2 focus-visible:outline-[#c3f5a0] enabled:hover:bg-[#d0f9b5] enabled:active:scale-[0.98] disabled:cursor-wait disabled:opacity-70"
          >
            {pending ? "ログイン中…" : "ログイン"}
          </button>
        </Form>
      </section>
    </main>
  );
}
