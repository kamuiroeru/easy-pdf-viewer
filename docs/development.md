# 開発ガイド

## セットアップと起動

1. `vp install` で依存パッケージをインストールします。
2. `.env.example` を `.env` にコピーし、コメントを参照して必要に応じて値を変更します。
3. `vp run dev` でクライアントと API を起動し、Vite が表示する URL（通常 `http://localhost:5173`）を開きます。

旧名の環境変数を使っている場合は、名前の先頭に `EPV_` を付けます（例: `CONTENT_ROOT` → `EPV_CONTENT_ROOT`）。

クライアントと API はそれぞれ `vp run dev:client`、`vp run dev:server` で個別に起動できます。

本番では下記のログイン設定を済ませてから、`vp run build` と `vp run start` を順に実行します。本番サーバーは HTTP で待ち受けます。リバースプロキシなどで HTTPS を受け付け、EPV に HTTP で転送するよう、運用環境に合わせて設定してください。ブラウザでは `EPV_AUTH_ORIGIN` に設定した HTTPS の URL を開きます。

`vp run preview` はクライアントのみのプレビューです。

`.env` または実行時の環境変数で `EPV_HOST` と `EPV_PORT` を指定すると、開発時と本番時の待ち受け先を変更できます。例えば `EPV_HOST=0.0.0.0` と `EPV_PORT=8080` を指定すると、すべてのネットワークインターフェースのポート 8080 で待ち受けます。未指定時の既定値は、開発時のクライアントが `localhost:5173`、本番時が `127.0.0.1:3000` です。ポートには 1〜65535 の整数を指定してください。実行時の環境変数は `.env` の設定より優先されます。

開発時の API は `127.0.0.1:3000` で待ち受け、Vite がリクエストを転送します。API のポートは `EPV_DEV_API_PORT` で変更できます。

## ログイン設定

本番サーバーの `.env` に次の3項目を設定してください。

- `EPV_AUTH_ORIGIN` に、ブラウザで開く HTTPS のオリジンを設定します。例は `https://pdf.example.test` です。
- `EPV_AUTH_USERNAME` に、ログインに使うユーザー名を設定します。使える文字は半角英数字、アンダースコア、ピリオドで、長さは3〜30文字です。
- `EPV_AUTH_PASSWORD_HASH` に、次の手順で生成したハッシュを設定します。

パスワードは8〜128文字で設定します。半角・全角スペースやタブなどの空白文字は使えません。

サーバーで Bash または Zsh を開き、次のコマンドを実行してください。最初のコマンドでパスワードを入力します。入力は画面に表示されません。

```sh
IFS= read -rs epv_new_password
printf '%s' "$epv_new_password" | vp run auth:hash
unset epv_new_password
```

すでに空白文字を含むパスワードを使っている場合は、更新前に空白文字を含まないパスワードでハッシュを生成してください。

パスワードを変えるときはハッシュを再生成し、`.env` を更新してアプリを再起動します。再起動するとすべてのセッションが失効します。Basic 認証から移行する場合は、`EPV_BASIC_AUTH_USER_PASS` を新しい3項目に置き換えてください。

開発時は3項目を省略すると認証なしで起動します。ログインを試す場合は、`EPV_AUTH_ORIGIN=http://localhost:5173` のように Vite のオリジンを指定してください。HTTP を指定できるのは開発時のループバックアドレスだけです。

## テストと静的チェック

- `vp test`: 全テストを1回実行
- `vp test watch`: watch モードで実行
- `vp test <ファイルパス>`: 指定したファイルを実行
- `vp test --project <名前>`: 指定したテストプロジェクトを実行
- `vp check`: フォーマット、lint、型チェックを実行
- `vp run typecheck`: 型チェックを実行

テストプロジェクトの名前、実行環境、対象ファイルのパターンは [`vite.config.ts`](../vite.config.ts) の `test.projects` を参照してください。

構成と設計方針は [アーキテクチャ](architecture.md) を参照してください。
