import express from "express";
import dotenv from "dotenv";
import multer from "multer";
import { createWorker } from "tesseract.js";

// 環境変数の読み込み
dotenv.config();
const app = express();
const port = 3000;

// 画像アップロードを受け取るためのmulter設定
const upload = multer({ storage: multer.memoryStorage() });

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

app.use(express.json());
app.use(express.static("dist"));

app.post("/api/parse-receipt", upload.single("receipt"), async (req, res) => {
  try {
    if (!workerInitialized) {
      await initWorker();
    }

    if (!req.file) {
      return res.status(400).json({ error: "画像ファイルが必要です。" });
    }

    // OCRで画像からテキストを抽出
    const { data } = await worker.recognize(req.file.buffer);
    const ocrText = data.text || "";

    if (!ocrText.trim()) {
      return res.status(400).json({ error: "OCRでテキストを抽出できませんでした。" });
    }

    // Claude APIにOCRテキストを渡してレシート内容を構造化
    const prompt = `以下はレシートのOCRテキストです。商品名、金額、日付、カテゴリを抽出し、JSON形式で出力してください。カテゴリは「食費」「日用品」「外食」「交通費」「その他」のいずれかに分類してください。出力は必ずJSONのみにしてください。\n\nOCRテキスト:\n${ocrText}\n\n出力例:\n{\n  "items": [\n    {"name":"牛乳","amount":250,"date":"2026-06-24","category":"日用品"},\n    {"name":"ランチ","amount":980,"date":"2026-06-24","category":"外食"}\n  ]\n}`;

    const response = await fetch("https://api.anthropic.com/v1/complete", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": CLAUDE_API_KEY
      },
      body: JSON.stringify({
        model: "claude-haiku",
        prompt,
        max_tokens_to_sample: 800,
        temperature: 0.0,
        top_p: 1
      })
    });

    const result = await response.json();
    const completion = result.completion || result.output || "";

    // Claudeの出力からJSONを抽出
    const jsonStart = completion.indexOf("{");
    const jsonEnd = completion.lastIndexOf("}");
    if (jsonStart === -1 || jsonEnd === -1) {
      return res.status(500).json({ error: "Claude APIの出力をJSONとして解析できませんでした。" });
    }

    const jsonText = completion.slice(jsonStart, jsonEnd + 1);
    const parsed = JSON.parse(jsonText);

    return res.json({ items: parsed.items || [], rawText: ocrText });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "サーバー側でエラーが発生しました。" });
  }
});

app.listen(port, () => {
  console.log(`Server listening on http://localhost:${port}`);
});
