#!/usr/bin/env node

/**
 * ローカル開発用テストスクリプト
 * 使用方法: node test-local.js <image_path> または npm run test
 *
 * このスクリプトはテストレシート画像をBase64に変換し、
 * サーバーのAPIにリクエストを送信して動作確認をします。
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// APIサーバーのエンドポイント
const API_BASE_URL = "http://localhost:3000";
const HEALTH_ENDPOINT = `${API_BASE_URL}/api/health`;
const PARSE_ENDPOINT = `${API_BASE_URL}/api/parse-receipt`;

// テストレシート画像のパス（引数から取得、なければサンプルを生成）
const imagePath = process.argv[2] || path.join(__dirname, "test-receipt.jpg");

console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
console.log("レシート読み込みシステム - ローカル動作確認テスト");
console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

/**
 * ヘルスチェック: サーバーが起動しているか確認
 */
async function checkHealth() {
  console.log("1. サーバーヘルスチェック中...");
  try {
    const response = await fetch(HEALTH_ENDPOINT);
    if (response.ok) {
      const data = await response.json();
      console.log(`   ✓ サーバーは稼働中: ${data.message}\n`);
      return true;
    } else {
      console.log(`   ✗ サーバーエラー: ${response.status}\n`);
      return false;
    }
  } catch (error) {
    console.log(`   ✗ サーバーに接続できません: ${error.message}`);
    console.log(`   ❓ サーバーが起動しているか確認してください: npm run server\n`);
    return false;
  }
}

/**
 * 画像ファイルをBase64に変換
 */
function imageToBase64(filePath) {
  console.log(`2. 画像ファイル読み込み: ${filePath}`);
  
  if (!fs.existsSync(filePath)) {
    console.log(`   ✗ ファイルが見つかりません\n`);
    return null;
  }

  const imageBuffer = fs.readFileSync(filePath);
  const base64String = imageBuffer.toString("base64");
  console.log(`   ✓ Base64変換完了 (${base64String.length}文字)\n`);
  
  return base64String;
}

/**
 * APIにリクエストを送信
 */
async function sendReceiptToAPI(base64String, fileName) {
  console.log(`3. レシート解析APIにリクエスト送信中...\n`);
  
  try {
    const response = await fetch(PARSE_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        imageBase64: base64String,
        fileName: fileName
      })
    });

    const data = await response.json();

    if (!response.ok) {
      console.log(`   ✗ APIエラー: ${data.error}\n`);
      return false;
    }

    console.log(`   ✓ レシート解析成功\n`);
    console.log("4. 抽出されたアイテム:\n");
    
    if (data.items && data.items.length > 0) {
      data.items.forEach((item, index) => {
        console.log(`   ${index + 1}. ${item.name}`);
        console.log(`      金額: ¥${item.amount}`);
        console.log(`      日付: ${item.date}`);
        console.log(`      カテゴリ: ${item.category}\n`);
      });
    } else {
      console.log("   アイテムが抽出されませんでした\n");
    }

    if (data.rawText) {
      console.log(`5. OCR抽出テキスト (最初200文字):\n`);
      console.log(`   ${data.rawText.substring(0, 200)}...\n`);
    }

    return true;
  } catch (error) {
    console.log(`   ✗ API通信エラー: ${error.message}\n`);
    return false;
  }
}

/**
 * メイン処理
 */
async function main() {
  // 1. ヘルスチェック
  const isHealthy = await checkHealth();
  if (!isHealthy) {
    process.exit(1);
  }

  // 2. 画像ファイル読み込み
  const base64String = imageToBase64(imagePath);
  if (!base64String) {
    process.exit(1);
  }

  // 3. APIにリクエスト送信
  const success = await sendReceiptToAPI(base64String, path.basename(imagePath));

  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  if (success) {
    console.log("テスト完了: ✓ すべてのチェックが成功しました");
  } else {
    console.log("テスト完了: ✗ エラーが発生しました");
    process.exit(1);
  }
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
}

main().catch(console.error);
