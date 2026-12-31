# デザイン

画面のデザインは Figma で管理します。UI の作成・変更や、デザインの作成を依頼されたときは、次のファイルを使ってください。

- Figma: https://www.figma.com/design/gH6dzs7gYTHAy5xZyxUbIJ/blog.nikomaru.dev?node-id=0-1
- fileKey: `gH6dzs7gYTHAy5xZyxUbIJ`

## 進め方

- 作業前に Figma の既存フレームを確認し、更新の場合は同じ画面のフレームを直します。新しい画面は、既存のフレームと重ならない位置に追加します。
- フレーム名は「画面 / 幅または状態」とします（例: `閲覧 / デスクトップ`、`編集 / モバイル`）。
- 記事ページは閲覧と編集の両方を、デスクトップ（1440px）とモバイル（390px）で用意します。
- 例に使う記事: https://blog.nikomaru.dev/posts/qxagbsxs07
- 画面全体のスクリーンショットを貼らず、編集できるレイヤーで作ります。

## 色とフォント

- 色の正は `app/styles/app.css` の `--color-*` です。Figma の変数 `color/*` は同じ名前に対応させ、変更するときは両方を揃えます。
- サイトのフォントは Gen Interface JP です。Figma で使えない場合は、欧文を Inter、和文を Noto Sans JP で代用します。
