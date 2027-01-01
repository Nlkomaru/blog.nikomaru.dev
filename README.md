# blog.nikomaru.dev

[Void](https://void.cloud) + Cloudflare Workers + [morinoparty/hagaki](https://github.com/morinoparty/hagaki) によるブログです。
記事は GitHub リポジトリ [`Nlkomaru/blog-content`](https://github.com/Nlkomaru/blog-content) に保存し、執筆権限は Better Auth (GitHub OAuth) で管理します。

## 機能

- **Void (`void` + `@void/react`)**: Vite ベースの SSR、Cloudflare Workers へのデプロイ
- **Tailwind CSS v4**、フォントは Gen Interface JP
- **hagaki 連携**:
  - GitHub (`Nlkomaru/blog-content`) をストレージとする Headless CMS
  - MDXEditor ベースのエディタ
  - 画像はブラウザで AVIF にエンコードし、本文と同じコミットで保存 (`hagaki/pending-images`)
- **Better Auth + GitHub OAuth**:
  - `ALLOWED_USERS`（既定: `Nlkomaru`）の GitHub login だけがサインイン・執筆できる
  - DB を持たず、セッションは Cookie キャッシュに載せる
  - 編集ページの loader と保存 API の冒頭で執筆者を検査する
  - コミッター情報はセッションの GitHub login から生成する
- **関連記事**: 近い記事どうしをつないだ図を記事ページの右下に表示する（狭い画面では本文の後に、題名の一覧と一緒に表示する）。`blog-content` のビルドが埋め込みベクトルから作る `related.json` を読む
- **サムネイル**: エディタで設定した画像を、関連記事の図と共有時のカード（`og:image`）に使う。未設定なら本文の最初の画像を使う
- **参考文献**: エディタに BibTeX を貼ると `content/article/<uuid>/reference/<id>.bib` に保存し、本文の `<Cite id="<id>" />` を `[1]` として表示する。画像には `<Image cite="<id>" />` で出典を付けられる
- **中央揃え・右揃え**: エディタの「中央揃え」「右揃え」、または `:::center` `:::right` で囲んだ段落を寄せて表示する
- **校正**: [`shuhitsu`](https://github.com/Nlkomaru/shuhitsu) を使い、エディタの「校正」で本文を OpenRouter 経由で Gemini Helium に送り、修正案を 1 件ずつ、またはまとめて反映する
- **引用**: 記事の末尾に BibTeX (`@misc`) を表示し、コピーできる
- **下書きの表示**: 執筆者がログインしているときは、記事ページ `/posts/<slug>` で下書きも読める（読者には 404 を返す）。保存後は `?uuid=` 付きで記事ページへ移り、CDN への反映前でも保存した内容を表示する
- **公開状態と削除**: 執筆者は記事ページとエディタから、記事を下書きに戻す・公開する・画像ごと削除することができる（削除しても git の履歴には残る）
- **varlock**: 環境変数を `env/.env.schema` で定義・検証する

## ディレクトリ構成

| パス                            | 内容                                                                               |
| ------------------------------- | ---------------------------------------------------------------------------------- |
| `app/pages/`                    | ページ (`/`, `/posts/[slug]`, `/posts/new`, `/posts/[slug]/edit`, `/auth/sign-in`) |
| `app/routes/`                   | API (`/api/auth/*` は Better Auth、`/api/posts/commit` は記事保存)                 |
| `app/middleware/01.session.ts`  | リクエストごとにセッションを解決する                                               |
| `app/lib/auth.ts`               | Better Auth 設定と執筆者ガード (`requireAuthor`, `requireAuthorPage`)              |
| `app/lib/post-editor-server.ts` | 記事の取得と保存 (`posts.save` で本文と AVIF 画像を 1 コミットにする)              |
| `app/lib/related-graph.ts`      | `related.json` から関連記事の図（つながりと配置）を作る                            |
| `app/env.ts`                    | Void に Worker シークレット名を宣言する                                            |
| `env/.env.schema`               | 環境変数の定義 (varlock)                                                           |
| `void.config.ts`                | Worker 名、カスタムドメイン、head、公開 Worker vars                                |

## 環境変数

すべて `env/.env.schema` に定義しています。Void はリポジトリ直下の `.env.*` / `.dev.vars*` を受け付けないため、varlock のファイルは `env/` に置きます。直下に `.env` や `.dev.vars` が残っている場合は削除し、値を `env/.env.local` に移してください。

| 種類                     | 変数                                                                                                                                      | 渡し先                          |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| 公開設定 (`#worker`)     | `HAGAKI_CDN_BASE_URL`, `HAGAKI_GITHUB_OWNER`, `HAGAKI_GITHUB_REPO`, `HAGAKI_GITHUB_BRANCH`, `HAGAKI_GITHUB_CONTENT_PATH`, `ALLOWED_USERS` | Worker vars（スキーマの既定値） |
| シークレット (`#secret`) | `HAGAKI_GITHUB_TOKEN`, `AUTH_SECRET`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`                                                          | Worker secrets（SSM から取得）  |
| デプロイ用 (`#deploy`)   | `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`                                                                                           | `void` CLI のみ（SSM から取得） |

シークレットとデプロイ用の値は AWS SSM Parameter Store（`ap-northeast-1`）から `awsParam()` で取得します。ブログ固有の値は `/github/nlkomaru/blog.nikomaru.dev/`、Cloudflare の値は `/github/nlkomaru/shared/` にあります。AWS の認証は既定のクレデンシャルチェーン（ローカルは AWS プロファイル、CI は OIDC ロール `github-actions-ssm-role`）を使います。

シークレットを追加するときは、SSM にパラメータを作り、`env/.env.schema`（`@tag(secret)` + `awsParam()`）と `app/env.ts` の両方に追加します。

GitHub OAuth App のコールバック URL:

- ローカル開発: `http://localhost:3000/api/auth/callback/github`
- 本番環境: `https://blog.nikomaru.dev/api/auth/callback/github`

## ローカル開発

1. `pnpm install`
2. AWS の認証情報を用意する（`aws configure` など）。SSM の本番値を使いたくない項目だけ `env/.env.local` で上書きする（ローカル用 OAuth App など）
3. `pnpm run env:check` で検証する
4. `pnpm run dev`（`varlock run --inject vars -- vp dev`、`env/.env.local` を変えたら再起動）

```sh
pnpm run check      # vp check --fix (Oxlint / Oxfmt)
pnpm run typecheck  # void prepare && tsc
pnpm run build      # vp build
```

必要なら `varlock encrypt --file env/.env.local` で値を端末内で暗号化できます。

## デプロイ

GitHub Actions は用途別に 3 つのワークフローに分かれています。

- `ci.yml`: PR ごとに `vp run ci`（`check:ci` / `test` / `typecheck` を並列実行 → `build`）を実行する
- `deploy.yml`: `main` への push（または手動実行）で `pnpm run deploy` を実行する
- `secrets.yml`: `env/.env.schema`・`app/env.ts`・`scripts/sync-worker-secrets.sh` の変更を `main` に push したとき（または手動実行）に `pnpm run secrets:sync` を実行する

ローカルから行う場合は、先に `env/.env.local` を退避してください（値は SSM から読まれます）。varlock は `env/.env.local` を常に読み込むため、開発用の上書きが本番に載ってしまいます。`secrets:sync` と `deploy` は CI 以外で `env/.env.local` があると中断します。

```sh
pnpm run secrets:sync  # #secret の値を Worker secrets に一括登録
pnpm run deploy        # void deploy --platform cloudflare
```

初回の `void deploy` はローカルで対話的に実行し、生成された `void.lock.json` をコミットしてから CI に任せてください。
