// One-time helper: copies the OCR engine files (Tesseract worker + WASM cores)
// into public/tesseract/ and downloads the English language data, gzipped.
// After this, image OCR runs fully on the local origin: no CDN requests.
//
// Run: node scripts/fetch-ocr-assets.mjs
import { copyFileSync, existsSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import path from "node:path";

const OUT_DIR = path.join(process.cwd(), "public", "tesseract");
const TESSERACT_DIR = path.join(process.cwd(), "node_modules", "tesseract.js");
const CORE_DIR = path.join(process.cwd(), "node_modules", "tesseract.js-core");
const TRAINEDDATA_URL = "https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/main/eng.traineddata";

// LSTM_ONLY (the default OCR engine mode) picks one of these three cores:
// relaxed SIMD, SIMD, or plain WASM. Each file embeds its WASM binary.
const CORE_FILES = [
  "tesseract-core-relaxedsimd-lstm.wasm.js",
  "tesseract-core-simd-lstm.wasm.js",
  "tesseract-core-lstm.wasm.js",
];

function copyInto(fileName, source, label) {
  if (!existsSync(source)) throw new Error(`Missing ${label}: ${source}`);
  copyFileSync(source, path.join(OUT_DIR, fileName));
  console.log(`${fileName} ${statSync(path.join(OUT_DIR, fileName)).size} bytes`);
}

async function main() {
  mkdirSync(OUT_DIR, { recursive: true });

  copyInto("worker.min.js", path.join(TESSERACT_DIR, "dist", "worker.min.js"), "Tesseract worker");
  for (const file of CORE_FILES) {
    copyInto(file, path.join(CORE_DIR, file), "Tesseract core");
  }
  copyInto("LICENSE-tesseract.js.txt", path.join(TESSERACT_DIR, "LICENSE.md"), "tesseract.js license");
  copyInto("LICENSE-tesseract-core.txt", path.join(CORE_DIR, "LICENSE"), "tesseract.js-core license");

  const response = await fetch(TRAINEDDATA_URL);
  if (!response.ok) throw new Error(`Language data download failed: HTTP ${response.status}`);
  const raw = Buffer.from(await response.arrayBuffer());
  if (raw.length < 100_000) throw new Error("Language data looks empty");
  const gz = gzipSync(raw, { level: 9 });
  writeFileSync(path.join(OUT_DIR, "eng.traineddata.gz"), gz);
  console.log(`eng.traineddata.gz ${gz.length} bytes (from ${raw.length} bytes)`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
