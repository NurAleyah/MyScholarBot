import "dotenv/config";
import path from "node:path";

function required(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing ${name}. Copy .env.example to .env and set it.`);
  return value;
}

function positiveInteger(value, fallback) {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export const config = {
  telegramToken: required("TELEGRAM_BOT_TOKEN"),
  knowledgePdfPath: path.resolve(required("KNOWLEDGE_PDF_PATH")),
  ollamaBaseUrl: (process.env.OLLAMA_BASE_URL || "http://127.0.0.1:11434").replace(/\/$/, ""),
  ollamaModel: process.env.OLLAMA_MODEL?.trim() || null,
  maxSourceExcerpts: positiveInteger(process.env.MAX_SOURCE_EXCERPTS, 1),
  port: positiveInteger(process.env.PORT, null),
  telegramWebAppUrl: process.env.TELEGRAM_WEB_APP_URL?.trim() || null
};

