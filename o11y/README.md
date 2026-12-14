# Ubuntu ホストの監視環境

Ubuntu ホスト上の Easy PDF Viewer は、`@hono/otel` で計測した HTTP リクエストのメトリクスを OTLP/HTTP で Grafana Alloy に送信します。Alloy はメトリクスを Prometheus に転送し、Grafana から参照できます。Alloy は OTLP ログとトレースも受け付け、それぞれ Loki と Tempo に転送します。

## Ubuntu VM での起動

VM に Docker Engine と Docker Compose プラグインを用意してください。インストール方法は [Docker の Ubuntu 向け手順](https://docs.docker.com/engine/install/ubuntu/) を参照してください。アプリのセットアップと本番起動は [開発ガイド](../docs/development.md) にあります。

リポジトリのルートで実行します。

```sh
docker compose -f o11y/compose.yaml up -d
docker compose -f o11y/compose.yaml ps
```

アプリの `.env` に次の行を追加し、アプリを再起動します。新規セットアップでは、`.env.example` にある同じ行のコメントを外して使えます。

```dotenv
OTEL_EXPORTER_OTLP_METRICS_ENDPOINT=http://127.0.0.1:4318/v1/metrics
```

アプリは約10秒ごとにメトリクスをエクスポートします。送信先を設定した状態でアプリに数回アクセスし、最初の送信を待ちます。VM 上で試す場合は、実際のアプリのポートに合わせて次のコマンドを実行してください。

```sh
curl -sS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3000/api/hello
curl -sS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3000/assets/o11y-check-missing.js
```

本番で未ログインの場合、最初のリクエストは `401` になります。そのレスポンスも集計されます。

## Grafana での確認

手元の端末から VM に SSH 接続します。`user@vm.example.test` は VM の接続先に置き換えてください。

```sh
ssh -N -L 127.0.0.1:3001:127.0.0.1:3001 user@vm.example.test
```

ブラウザで `http://127.0.0.1:3001` を開き、初回はユーザー名 `admin`、パスワード `admin` でログインしてパスワードを変更します。Grafana の **Explore** でデータソース **Prometheus** を選び、次の PromQL を実行します。

```promql
sum by (http_request_method, http_response_status_code) (http_server_request_duration_seconds_count)
```

リクエスト処理時間のヒストグラムの `_count` で、`GET` と `curl` に表示されたステータスコードの件数を確認できます。

## 停止とデータの保存先

```sh
docker compose -f o11y/compose.yaml down
```

メトリクスは Compose の名前付きボリューム `prometheus-data` に保存されます。Loki のログ、Tempo のトレース、Grafana の設定にも、それぞれ名前付きボリュームを使います。上記の `down` で停止し、同じ Compose プロジェクトで `up -d` するとデータを引き継げます。`down -v` はボリュームごと削除します。
