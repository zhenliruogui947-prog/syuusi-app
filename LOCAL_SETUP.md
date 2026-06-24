# ローカル動作確認ガイド

## セットアップ

### 1. 依存関係のインストール
```bash
npm install
```

### 2. 環境変数の設定
`.env.example` をコピーして `.env` を作成し、Claude APIキーを設定します。
```bash
cp .env.example .env
```

`.env` ファイルを開いて、以下を入力：
```dotenv
CLAUDE_API_KEY=your_actual_claude_api_key
```

### 3. 開発サーバーの起動
```bash
npm run dev
```

以下が表示されたら成功です：
```
Server listening on http://localhost:3000
VITE v5.x.x ready in xxx ms

➜  Local:   http://localhost:5173/
➜  press h to show help
```

## 動作確認

### ブラウザでのテスト
1. `http://localhost:5173` にアクセス
2. 「レシート画像を選択」ボタンをクリック
3. JPEGのレシート画像をアップロード
4. システムが以下の処理を実行します：
   - 画像をBase64に変換
   - サーバーに送信
   - OCR処理で画像からテキストを抽出
   - Claude APIでレシート内容を分類
   - 結果を画面に表示

### コンソール出力での確認
サーバーターミナルのコンソールで以下のログを確認できます：
```
レシート処理開始: receipt.jpg
OCR処理中...
OCR結果 (最初100文字): ...
Claude API呼び出し中...
Claude応答 (最初100文字): {...
抽出完了: 3件のアイテム
```

### ヘルスチェック
```bash
curl http://localhost:3000/api/health
```

期待される応答：
```json
{"status":"ok","message":"サーバーは稼働中です"}
```

## トラブルシューティング

### エラー: "CLAUDE_API_KEY が.envに設定されていません"
→ `.env` ファイルを確認し、正しいAPIキーが設定されているか確認してください。

### エラー: "OCRでテキストを抽出できませんでした"
→ アップロードした画像が不鮮明な場合があります。より鮮明なレシート画像を試してください。

### エラー: "Claude APIの出力をJSONとして解析できませんでした"
→ OCR結果の品質が低い可能性があります。コンソールログで「OCR結果」を確認してください。

### プロセスポートが既に使用されている
```bash
# ポート 3000 を使用しているプロセスを確認（Windows）
netstat -ano | findstr :3000

# ポート 5173 を使用しているプロセスを確認（Windows）
netstat -ano | findstr :5173
```

## データ保存について

- 登録したレシートデータはブラウザのローカルストレージに保存されます
- ブラウザのキャッシュをクリアするとデータが消去されます
- 本番環境ではデータベースに保存することを推奨します

## ファイル構成

```
syuusi-app/
├── server.js              # Node.js/Expressバックエンド
├── src/
│   ├── App.jsx           # React メインコンポーネント
│   ├── main.jsx          # Reactアプリケーション初期化
│   └── index.css         # スタイル
├── index.html            # HTMLエントリ
├── package.json          # 依存関係定義
├── vite.config.js        # Vite設定
├── .env.example          # 環境変数テンプレート
├── .env                  # 環境変数（.gitignoreに含む）
├── .gitignore            # Git除外ファイル
└── CLAUD.md              # プロジェクト説明
```
