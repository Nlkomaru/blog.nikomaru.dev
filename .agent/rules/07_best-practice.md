# 推奨される書き方

## Void & Cloudflare Workers

- **ビルド / デプロイ**: `cf` CLI や wrangler ではなく `void`（`pnpm run build` / `pnpm run deploy`）を使います。
- **サーバー処理**: 機密情報や `cloudflare:workers` の `env` は `*.server.ts`・`app/routes/`・`app/middleware/`・`app/lib/` でのみ扱います。
- **エラー**: 利用者に見せるエラーは `HTTPException`（hono）で投げます。素の `Error` は本番で汎用 500 になります。
- **API ルートの CSRF**: page actions と違い API ルートには Origin 検査がないため、書き込み API では Origin を自前で検査します。

## 環境変数（varlock）

- 定義は `env/.env.schema` に集約します。リポジトリ直下に `.env*` / `.dev.vars*` を置かないでください（Void が起動を拒否し、直下の `.env` は全キーが dev Worker に渡ります）。
- 公開設定は `@public @tag(worker)` を付けると `void.config.ts` が Worker vars にします。
- Worker シークレットを追加するときは、`env/.env.schema`（`@tag(secret)`）と `app/env.ts` の両方に追加します。
- `CLOUDFLARE_*` は `@tag(deploy)` で、Worker には渡しません。

## Better Auth & 認証認可

- **執筆者限定ブログ**: ユーザー認証は `ALLOWED_USERS`（デフォルト: `Nlkomaru`）に一致する GitHub ユーザーのみ許可する設定（`user.validateUserInfo` フック）を維持してください。
- **認可ガード**: 書き込み API / action では冒頭で必ず `requireAuthor(c)`、エディタ系ページの loader では冒頭で `requireAuthorPage(c)` を呼んでください（判定は `isAllowedAuthor()`、GitHub login のみ）。
- **セッションキャッシュ**: サーバーレス環境（Cloudflare Workers）での高速動作のため、Cookie キャッシュ（`session.cookieCache`）を有効にしています。

## コンテンツ管理 & @morinoparty/hagaki

- **コンテンツリポジトリ**: 記事の MDX およびアップロード画像は、ブログ本体ではなくコンテンツ用リポジトリ `Nlkomaru/blog-content`（`content/article/<uuid>/index.mdx`）に保存・コミットします。
- **画像最適化**: 画像は `@jsquash/avif` を用いてクライアント／エディタ側で AVIF 形式に変換し、MDX と同時に 1 つのコミットとして GitHub API 経由でプッシュします。
- **コミッター解決**: Better Auth セッションのユーザー情報から `post-editor-server.ts` で `committerFromBetterAuth` を用いて、正しいコミッター情報（GitHub login の noreply メール等）を `posts.save` に渡してください。

## テストと検証

- コード変更後は、以下の 3 つのコマンドがすべて成功することを確認してください:
  1. `pnpm run check:ci` (`vp check` によるコード整形と静的解析)
  2. `pnpm run build` (`vp build`)
  3. `pnpm run typecheck` (`void prepare` による型生成と TypeScript の型チェック)
