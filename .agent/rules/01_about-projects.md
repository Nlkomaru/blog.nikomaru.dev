## このアプリケーションの概要

「blog.nikomaru.dev」は、Nlkomaru による技術ブログ・開発ログです。
フロントエンドリポジトリ名は `Nlkomaru/blog.nikomaru.dev` です。

## 目的

`@morinoparty/hagaki` をコアエンジンとし、Void + Cloudflare Workers 上で動作するブログを提供します。

- **閲覧**: 誰でも記事一覧（トップページ）、記事詳細を閲覧できます。
- **執筆・管理**: Better Auth + GitHub OAuth を利用し、許可された執筆者（`Nlkomaru`）のみが記事の新規作成・編集を行えます。
- **コンテンツ管理**: 記事の本文（MDX）および画像（AVIF）は GitHub 上のコンテンツリポジトリ `Nlkomaru/blog-content` に直接コミット・保管されます。

## ドメイン

- 本番カスタムドメイン: `https://blog.nikomaru.dev`
- Cloudflare Workers ドメイン: `https://blog-nikomaru-dev.nikomaru.workers.dev`

## 主な技術スタック

- **言語**: TypeScript (Node.js 26)
- **パッケージマネージャ**: pnpm
- **フレームワーク**: Void (`void` + `@void/react`。Vite ベースのフルスタックフレームワーク、Cloudflare Workers 向け)
- **ルーティング**: Void のファイルベースルーティング (`app/pages/` = ページ、`app/routes/` = API)
- **環境変数**: varlock (`env/.env.schema`)
- **コンテンツエンジン**: `@morinoparty/hagaki` (MDX、MDXEditor、画像変換)
- **認証**: Better Auth (Cookieキャッシュ、GitHub OAuth)
- **UI / スタイル**: Tailwind CSS v4, Gen Interface JP
- **画像最適化**: `@jsquash/avif`
- **Linter / Formatter**: Vite+ (`vp check`: Oxlint / Oxfmt)
- **ホスティング**: Cloudflare Workers (`void deploy`、CI/CD: GitHub Actions)

## モジュール・リポジトリ構成

- `Nlkomaru/blog.nikomaru.dev` - ブログ本体（フロントエンド & SSR Worker）
- `Nlkomaru/blog-content` - 記事・画像管理用リポジトリ
