## ディレクトリ配置規則

`void.config.ts` の `sourceDir: "app"` により、Void の規約ディレクトリは `app/` 配下にあります。

- `app/pages/` - ページ（ファイルベースルーティング）。`X.server.ts` に `loader` / `actions` / `head`、`X.tsx` にコンポーネント
  - `layout.tsx`: ルートレイアウト（ヘッダー）。`useShared()` でセッションを読む
  - `index.tsx`: トップページ（記事一覧）
  - `posts/[slug].tsx`: 記事詳細ページ
  - `posts/new.tsx`: 記事新規作成ページ（`ssr = false`、スラッグはタイトルから生成）
  - `posts/[slug]/edit.tsx`: 記事編集ページ（`ssr = false`、保存後は `/posts/<slug>?uuid=` に移動）
  - `auth/sign-in.tsx`: GitHub サインイン / サインアウト（page actions）
  - `_not-found.tsx`, `_error.tsx`: エラー表示
- `app/routes/` - API ルート
  - `api/auth/[...all].ts`: Better Auth ハンドラー
  - `api/posts/commit.ts`: 記事保存 API（Origin / Content-Type 検査 + `requireAuthor`）
- `app/middleware/01.session.ts` - リクエストごとにセッションを解決し、`authSession` と `shared` を設定
- `app/env.ts` - Void に Worker シークレット名を宣言する（値は varlock）
- `app/components/` - `editor.tsx`, `post-editor.tsx`, `post-body.tsx`, `editor-i18n.ts`, `use-popover.ts`（日付・サムネイル・「⋯」メニューの開閉）
- `app/lib/` - サーバー / 共通ヘルパー
  - `auth.ts`: Better Auth 設定（`validateUserInfo` による制限）と `isAllowedAuthor` / `requireAuthor` / `requireAuthorPage`
  - `hagaki.ts`: hagaki クライアント生成
  - `post-editor-server.ts`: 記事取得（`getEditorPost`）と保存（`commitPost`）
  - `post-editor-images.ts`, `image-paths.ts`: エディタの画像処理
- `app/varlock-env.d.ts` - varlock が生成する型（コミットする）。`app/worker-env.d.ts` で `cloudflare:workers` の `env` に割り当てる
- `env/.env.schema` - 環境変数の定義（varlock）。ローカル値は `env/.env.local`（gitignore）
- `scripts/sync-worker-secrets.sh` - Worker シークレットの一括登録
- `void.config.ts` - Void 設定（Worker 名、カスタムドメイン、head、公開 Worker vars）
- `vite.config.ts` - Vite+ 設定（`vp check` / build）
- `.github/workflows/deploy.yml` - CI（check / build / typecheck）と main への push 時のデプロイ
