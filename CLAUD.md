# CLAUD.md

## 概要
このWebアプリは、レシート画像をアップロードするとClaude APIを通じてレシート内容を自動読み取りし、商品名・金額・日付・カテゴリを一覧表示します。カテゴリ別の集計をChart.jsで表示し、登録データはローカルストレージに保存されます。

## 主要機能
- レシート画像をアップロードして自動読取
- 商品名、金額、日付、カテゴリを抽出
- カテゴリ別（食費・日用品・外食・交通費・その他）の自動分類
- Chart.jsで円グラフと月別棒グラフを表示
- 登録データはローカルストレージに保存し、リロード後も保持

## 技術構成
- フロントエンド: React + Vite
- バックエンド: Node.js + Express
- AI連携: Claude API（モデル: `claude-haiku`）
- 環境変数管理: `.env`（`.gitignore`に含む）

## 使い方
1. ルートディレクトリで依存関係をインストール
   ```bash
   npm install
   ```
2. `.env.example`をコピーして`.env`を作成
   ```bash
   cp .env.example .env
   ```
3. `.env`にClaude APIキーを設定
   ```dotenv
   CLAUDE_API_KEY=your_claude_api_key_here
   ```
4. 開発サーバーを起動
   ```bash
   npm run dev
   ```
5. ブラウザで `http://localhost:5173` にアクセス

## Claude API連携
- バックエンドの `server.js` が Claude API を呼び出します。
- ブラウザ側は直接APIキーを扱わず、サーバー経由でAPIコールを行います。
- 送信されたレシート画像はBase64エンコードされ、`claude-haiku`モデルへ渡されます。
- ClaudeにはJSON形式での出力を指示し、商品名・金額・日付・カテゴリを抽出します。

## 重要ファイル
- `server.js` - ExpressサーバーとClaude API呼び出し
- `src/App.jsx` - アップロード、一覧表示、チャート表示、ローカル保存
- `src/main.jsx` - Reactアプリ起動
- `vite.config.js` - フロントエンド開発サーバー設定とAPIプロキシ
- `.gitignore` - `.env`を除外

## 備考
- 本アプリはローカルストレージを使ってデータを保持します。
- 本番環境では、APIキーを安全に管理するためにサーバー環境変数を利用してください。
