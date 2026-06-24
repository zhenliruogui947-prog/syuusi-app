import express from "express";
import dotenv from "dotenv";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createWorker } from "tesseract.js";

// 環境変数の読み込み
dotenv.config();
const app = express();
const port = 3000;

// __dirname を ES Modules で使用できるようにする
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Claude APIキーを環境変数から取得
const CLAUDE_API_KEY = process.env.CLAUDE_API_KEY;
if (!CLAUDE_API_KEY) {
  console.error("ERROR: CLAUDE_API_KEYが.envに設定されていません。");
  process.exit(1);
}

// Tesseract OCRの初期化
const worker = createWorker({ logger: () => {} });
let workerInitialized = false;
async function initWorker() {
  await worker.load();
  await worker.loadLanguage("jpn+eng");
  await worker.initialize("jpn+eng");
  workerInitialized = true;
}
initWorker();

app.use(express.json({ limit: "10mb" }));
app.use(express.static("dist"));

app.post("/api/parse-receipt", async (req, res) => {
  try {
    if (!workerInitialized) {
      await initWorker();
    }

    const { imageBase64, fileName } = req.body;

    if (!imageBase64) {
      return res.status(400).json({ error: "Base64エンコードされた画像が必要です。" });
    }

    console.log(`レシート処理開始: ${fileName || "unknown"}`);

    // Base64をデコードして一時ファイルに保存
    const buffer = Buffer.from(imageBase64, "base64");
    const tempDir = path.join(__dirname, "temp");
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir);
    }
    const tempFile = path.join(tempDir, `receipt_${Date.now()}.jpg`);
    fs.writeFileSync(tempFile, buffer);

    // OCRで画像からテキストを抽出
    console.log("OCR処理中...");
    const { data } = await worker.recognize(tempFile);
    const ocrText = data.text || "";
    console.log(`OCR結果 (最初100文字): ${ocrText.substring(0, 100)}`);

    // 一時ファイルを削除
    fs.unlinkSync(tempFile);

    if (!ocrText.trim()) {
      return res.status(400).json({ error: "OCRでテキストを抽出できませんでした。" });
    }

    // Claude APIにOCRテキストを渡してレシート内容を構造化
    const prompt = `以下はレシートのOCRテキストです。商品名、金額、日付、カテゴリを抽出し、JSON形式で出力してください。カテゴリは「食費」「日用品」「外食」「交通費」「その他」のいずれかに分類してください。出力は必ずJSONのみにしてください。

OCRテキスト:
${ocrText}

出力例:
{
  "items": [
    {"name":"牛乳","amount":250,"date":"2026-06-24","category":"日用品"},
    {"name":"ランチ","amount":980,"date":"2026-06-24","category":"外食"}
  ]
}`;

    console.log("Claude API呼び出し中...");

    // Claude Messages APIを使用（最新バージョン）
    const claudeResponse = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": CLAUDE_API_KEY,
        "anthropic-version": "2023-06-01"
      },
      body: JSON.stringify({
        model: "claude-3-5-haiku-20241022",
        max_tokens: 1024,
        messages: [
          {
            role: "user",
            content: prompt
          }
        ]
      })
    });

    if (!claudeResponse.ok) {
      const errorData = await claudeResponse.json();
      console.error("Claude API Error:", errorData);
      return res.status(500).json({
        error: `Claude API エラー: ${claudeResponse.status} - ${errorData.message || "不明なエラー"}`
      });
    }

    const claudeData = await claudeResponse.json();
    const responseText = claudeData.content?.[0]?.text || "";

    console.log(`Claude応答 (最初100文字): ${responseText.substring(0, 100)}`);

    // Claudeの出力からJSONを抽出
    const jsonStart = responseText.indexOf("{");
    const jsonEnd = responseText.lastIndexOf("}");
    if (jsonStart === -1 || jsonEnd === -1) {
      console.error("JSON抽出失敗:", responseText);
      return res.status(500).json({
        error: "Claude APIの出力をJSONとして解析できませんでした。"
      });
    }

    const jsonText = responseText.slice(jsonStart, jsonEnd + 1);
    const parsed = JSON.parse(jsonText);

    console.log(`抽出完了: ${parsed.items?.length || 0}件のアイテム`);
    return res.json({ items: parsed.items || [], rawText: ocrText });
  } catch (error) {
    console.error("サーバーエラー:", error);
    return res.status(500).json({
      error: `サーバー側でエラーが発生しました: ${error.message}`
    });
  }
});

// ヘルスチェックエンドポイント
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", message: "サーバーは稼働中です" });
});

app.listen(port, () => {
  console.log(`Server listening on http://localhost:${port}`);
  console.log("レシート解析API: POST /api/parse-receipt");
  console.log("Body: { imageBase64: string, fileName?: string }");
  console.log("ヘルスチェック: GET /api/health");
});
