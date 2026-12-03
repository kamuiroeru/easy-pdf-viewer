# 開発ガイド

## セットアップと起動

1. `vp install` で依存パッケージをインストールします。
2. `.env.example` を `.env` にコピーし、コメントを参照して必要に応じて値を変更します。
3. `vp run dev` でクライアントと API を起動し、Vite が表示する URL（通常 `http://localhost:5173`）を開きます。

旧名の環境変数を使っている場合は、名前の先頭に `EPV_` を付けます（例: `CONTENT_ROOT` → `EPV_CONTENT_ROOT`）。

クライアントと API はそれぞれ `vp run dev:client`、`vp run dev:server` で個別に起動できます。

ビルドしたアプリを実行するには、`vp run build` のあとに `vp run start` を実行し、`http://127.0.0.1:3000` を開きます。`vp run preview` はクライアントのみのプレビューです。

`.env` または実行時の環境変数で `EPV_HOST` と `EPV_PORT` を指定すると、開発時と本番時の待ち受け先を変更できます。例えば `EPV_HOST=0.0.0.0` と `EPV_PORT=8080` を指定すると、すべてのネットワークインターフェースのポート 8080 で待ち受けます。未指定時の既定値は、開発時のクライアントが `localhost:5173`、本番時が `127.0.0.1:3000` です。ポートには 1〜65535 の整数を指定してください。実行時の環境変数は `.env` の設定より優先されます。

開発時の API は `127.0.0.1:3000` で待ち受け、Vite がリクエストを転送します。API のポートは `EPV_DEV_API_PORT` で変更できます。

## テストと静的チェック

- `vp test`: 全テストを1回実行
- `vp test watch`: watch モードで実行
- `vp test <ファイルパス>`: 指定したファイルを実行
- `vp test --project <名前>`: 指定したテストプロジェクトを実行
- `vp check`: フォーマット、lint、型チェックを実行
- `vp run typecheck`: 型チェックを実行

テストプロジェクトの名前、実行環境、対象ファイルのパターンは [`vite.config.ts`](../vite.config.ts) の `test.projects` を参照してください。

構成と設計方針は [アーキテクチャ](architecture.md) を参照してください。
