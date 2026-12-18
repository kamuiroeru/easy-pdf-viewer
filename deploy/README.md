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

## GitHub Actions による自動デプロイ

main への push 時に CI が成功すると（`docs/` 配下のみの変更を除く）、GitHub Actions から SSH で本番サーバーの CD スクリプトを起動します。CI で検証済みのコミットを取得し、依存関係のインストール、ビルド、サービスの再起動を順に実行します。

### 本番サーバーの設定

アプリの実行ユーザーで、公開リポジトリを HTTPS で取得できるように設定しておきます。作業ツリーは main ブランチを使用します。

```sh
git remote set-url origin https://github.com/kamuiroeru/easy-pdf-viewer.git
./deploy/generate_cd_script.sh
sudo install -o root -g root -m 755 deploy/out/cd.sh /usr/local/bin/easy-pdf-viewer-cd
```

CD 専用の SSH 鍵ペアを用意し、公開鍵をアプリの実行ユーザーの `~/.ssh/authorized_keys` に以下の形式で登録します。

```text
restrict,command="/usr/local/bin/easy-pdf-viewer-cd" ssh-ed25519 AAAA...
```

`sudo visudo -f /etc/sudoers.d/easy-pdf-viewer-cd` で、アプリの実行ユーザーに対象サービスの再起動を許可します。以下の `epv` は実際のユーザー名に置き換えてください。

```sudoers
epv ALL=(root) NOPASSWD: /usr/bin/systemctl restart easy-pdf-viewer.service
```

CD スクリプトを変更した場合は、生成と `sudo install` を再実行します。初回の CD が失敗した場合は、サーバーと GitHub の設定を完了してから Actions で失敗したジョブを再実行してください。

### GitHub の設定

リポジトリの Settings > Environments で `production` を作成し、デプロイを main ブランチに限定します。Environment secrets に以下を登録します。

| Secret                   | 内容                                                       |
| ------------------------ | ---------------------------------------------------------- |
| `DEPLOY_HOST`            | 本番サーバーのホスト名または IP アドレス                   |
| `DEPLOY_USER`            | アプリの実行ユーザー名                                     |
| `DEPLOY_SSH_PRIVATE_KEY` | CD 専用 SSH 秘密鍵                                         |
| `DEPLOY_KNOWN_HOSTS`     | 本番サーバーの確認済み SSH ホスト鍵を含む known_hosts の行 |

ホスト鍵は本番サーバーの管理経路で照合したものを登録してください。
