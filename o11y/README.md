# Ubuntu ホストの監視環境

Ubuntu ホスト上の Easy PDF Viewer からメトリクスを収集し、Grafana で参照するための監視スタックです。

## 構成

アプリは `@hono/otel` で計測した HTTP リクエストのメトリクスを約 10 秒ごとに OTLP/HTTP で Grafana Alloy へ送信します。Alloy はメトリクスに加えて OTLP ログ・トレースも受け付け、各バックエンドへ転送します。また、systemd の `easy-pdf-viewer.service` の journal ログを収集し、Loki に送信します。

| サービス      | 役割                                     | ホスト公開ポート | データボリューム  |
| ------------- | ---------------------------------------- | ---------------- | ----------------- |
| Grafana Alloy | OTLP/HTTP の受信、journal ログ収集、転送 | `127.0.0.1:4318` | `alloy-data`      |
| Prometheus    | メトリクスの保存                         | なし             | `prometheus-data` |
| Loki          | ログの保存                               | なし             | `loki-data`       |
| Tempo         | トレースの保存                           | なし             | `tempo-data`      |
| Grafana       | メトリクス・ログ・トレースの参照 UI      | `127.0.0.1:3001` | `grafana-data`    |

- Alloy と Grafana は `127.0.0.1` のみにバインドしているため、外部から Grafana を開く際は SSH ポートフォワーディングを使います。
- Grafana にはデータソースとして Prometheus・Loki・Tempo を登録済みです。

## 前提条件

Ubuntu VM に以下を用意してください。

- Docker Engine と Docker Compose プラグイン（[Docker の Ubuntu 向け手順](https://docs.docker.com/engine/install/ubuntu/)）
- Easy PDF Viewer 本体のセットアップと本番起動（[開発ガイド](../docs/development.md)）
- journal ログを収集する場合は [systemd による起動](../deploy/README.md)

## セットアップ手順（Ubuntu VM 上）

### 1. 監視スタックを起動する

リポジトリのルートで実行します。

```sh
docker compose -f o11y/compose.yaml up -d
docker compose -f o11y/compose.yaml ps
```

### 2. アプリの送信先を設定して再起動する

アプリの `.env` に次の行を追加し、アプリを再起動します。新規セットアップでは `.env.example` の同じ行のコメントを外して使えます。

```dotenv
OTEL_EXPORTER_OTLP_METRICS_ENDPOINT=http://127.0.0.1:4318/v1/metrics
```

### 3. 確認用のリクエストを送る

送信先を設定した状態でアプリに数回アクセスし、最初のメトリクス送信（約 10 秒）を待ちます。ポートは実際のアプリの設定に合わせてください。

```sh
curl -sS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3000/api/hello
curl -sS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3000/assets/o11y-check-missing.js
```

本番環境で未ログインの場合、最初のリクエストは `401` を返しますが、そのレスポンスも集計されます。

## Grafana での確認（手元の端末）

### 1. SSH ポートフォワーディングで接続する

`user@vm.example.test` は VM の接続先に置き換えてください。

```sh
ssh -N -L 127.0.0.1:3001:127.0.0.1:3001 user@vm.example.test
```

### 2. Grafana にログインする

1. ブラウザで `http://127.0.0.1:3001` を開きます。
2. 初回はユーザー名 `admin`、パスワード `admin` でログインし、パスワードを変更します。

### 3. メトリクスを確認する

Grafana の **Explore** でデータソース **Prometheus** を選び、次の PromQL を実行します。

```promql
sum by (http_request_method, http_response_status_code) (http_server_request_duration_seconds_count)
```

リクエスト処理時間ヒストグラムの `_count` により、`GET` と `curl` に表示されたステータスコードごとの件数を確認できます。

### 4. ログを確認する

Ubuntu VM 上でアプリを再起動し、起動時のログを確認します。

```sh
sudo systemctl restart easy-pdf-viewer
sudo journalctl -u easy-pdf-viewer -n 20 --no-pager
```

Grafana の **Explore** でデータソース **Loki** を選び、次の LogQL を実行します。

```logql
{service="easy-pdf-viewer"}
```

時間範囲を直近 15 分に設定し、journal と同じログが表示されることを確認します。

## 停止とデータの扱い

監視スタックを停止する場合は、リポジトリのルートで以下を実行します。

```sh
docker compose -f o11y/compose.yaml down
```

- データは各サービスの名前付きボリューム（`alloy-data` / `prometheus-data` / `loki-data` / `tempo-data` / `grafana-data`）に保存されます。
- `down` で停止したあと、同じ Compose プロジェクトで `up -d` するとデータを引き継げます。
- ボリュームごと削除する場合は `down -v` を実行してください。
