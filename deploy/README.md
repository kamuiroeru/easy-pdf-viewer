# systemd による起動

Ubuntu で `envsubst` が必要な場合は `sudo apt install gettext-base` でインストールしてください。

リポジトリのルートで `.env` を設定し、アプリを実行するユーザーで以下を実行します。

```sh
vp install
vp run build
./deploy/install.sh
```

インストール時に実行ユーザー、リポジトリの絶対パス、Node.js の実行ファイルの絶対パスを取得し、`deploy/out/easy-pdf-viewer.service` を生成します。systemd に配置し、自動起動を有効にしてサービスを起動します。再実行するとサービスを再起動します。

```sh
sudo systemctl status easy-pdf-viewer
sudo journalctl -u easy-pdf-viewer -f
sudo systemctl restart easy-pdf-viewer
```

サービスの停止、自動起動の解除、ユニットファイルの削除は以下で行います。

```sh
./deploy/uninstall.sh
```
