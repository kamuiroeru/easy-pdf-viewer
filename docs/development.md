# 開発ガイド

## セットアップと起動

1. `vp install` で依存パッケージをインストールします。
2. `.env.example` を `.env` にコピーし、コメントを参照して必要に応じて値を変更します。
3. `vp run dev` でクライアントと API を起動し、Vite が表示する URL（通常 `http://localhost:5173`）を開きます。

旧名の環境変数を使っている場合は、名前の先頭に `EPV_` を付けます（例: `CONTENT_ROOT` → `EPV_CONTENT_ROOT`）。

クライアントと API はそれぞれ `vp run dev:client`、`vp run dev:server` で個別に起動できます。

ビルドしたアプリを実行するには、`vp run build` のあとに `vp run start` を実行し、`http://127.0.0.1:3000` を開きます。`vp run preview` はクライアントのみのプレビューです。

## テストと静的チェック

- `vp test`: 全テストを1回実行
- `vp test watch`: watch モードで実行
- `vp test <ファイルパス>`: 指定したファイルを実行
- `vp test --project <名前>`: 指定したテストプロジェクトを実行
- `vp check`: フォーマット、lint、型チェックを実行
- `vp run typecheck`: 型チェックを実行

テストプロジェクトの名前、実行環境、対象ファイルのパターンは [`vite.config.ts`](../vite.config.ts) の `test.projects` を参照してください。jsdom では実ブラウザーのレイアウトや描画は検証できません。

構成と設計方針は [アーキテクチャ](architecture.md) を参照してください。
