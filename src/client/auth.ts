import { replace, type ActionFunctionArgs } from "react-router";
import { directoryUrl } from "@fe/components/directory/directoryUrl";
import {
  AUTH_SIGN_IN_PATH,
  AUTH_SIGN_OUT_PATH,
  PASSWORD_WHITESPACE,
  PASSWORD_WHITESPACE_MESSAGE,
  loginUrl,
} from "@s/auth";

export async function loginAction({
  request,
}: ActionFunctionArgs): Promise<Response | { message: string }> {
  const form = await request.formData();
  const username = form.get("username");
  const password = form.get("password");
  if (typeof username !== "string" || typeof password !== "string" || !username || !password) {
    return { message: "ユーザー名とパスワードを入力してください。" };
  }
  if (PASSWORD_WHITESPACE.test(password)) {
    return { message: PASSWORD_WHITESPACE_MESSAGE };
  }
  try {
    const response = await fetch(AUTH_SIGN_IN_PATH, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
      signal: request.signal,
    });
    if (response.ok) {
      const path = new URL(request.url).searchParams.get("path") ?? "";
      return replace(directoryUrl(path));
    }
    if (response.status === 400 || response.status === 401) {
      return { message: "ユーザー名またはパスワードが正しくありません。" };
    }
    if (response.status === 429) {
      return { message: "ログインの試行が多すぎます。少し待ってからお試しください。" };
    }
  } catch {
    return { message: "サーバーに接続できませんでした。" };
  }
  return { message: "ログインできませんでした。" };
}

export async function logoutAction({
  request,
}: ActionFunctionArgs): Promise<Response | { message: string }> {
  try {
    const response = await fetch(AUTH_SIGN_OUT_PATH, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
      signal: request.signal,
    });
    if (response.ok || response.status === 401) {
      const path = new URL(request.url).searchParams.get("path") ?? "";
      return replace(loginUrl(path));
    }
  } catch {
    return { message: "サーバーに接続できませんでした。" };
  }
  return { message: "ログアウトできませんでした。" };
}
