import fs from "node:fs/promises";
import path from "node:path";
import { PDFParse } from "pdf-parse";

const STOP_WORDS = new Set([
  "a", "about", "an", "and", "are", "as", "at", "be", "by", "can", "does", "for", "from", "help", "how", "i", "in", "is", "it", "me", "of", "on", "or", "please", "question", "say", "source", "tell", "the", "to", "what", "with", "yang", "dan", "di", "ke", "untuk", "dari", "saya", "ada", "ini", "itu", "boleh", "kah", "atau", "dengan", "pada", "dalam", "mohon", "permohonan"
]);

const DOMAIN_ANCHORS = new Set([
  "jpa", "mara", "petronas", "ptptn", "bnm", "kijang", "khazanah", "b40", "bumiputera", "ytp", "tesp", "pidn", "pil", "ppf"
]);

function tokens(value) {
  return [...new Set(
    value.toLowerCase().match(/[\p{L}\p{N}]{2,}/gu)?.filter((word) => !STOP_WORDS.has(word)) ?? []
  )];
}

function chunkText(text, page) {
  const normalized = text.replace(/\s+/g, " ").trim();
  const sentences = normalized.split(/(?<=[.!?])\s+/u);
  const chunks = [];
  let current = "";

  for (const sentence of sentences) {
    if ((current + " " + sentence).length > 850 && current) {
      chunks.push({ page, text: current });
      current = sentence;
    } else {
      current = `${current} ${sentence}`.trim();
    }
  }
  if (current) chunks.push({ page, text: current });
  return chunks;
}

export async function loadKnowledge(pdfPath) {
  const buffer = await fs.readFile(pdfPath);
  const parser = new PDFParse({ data: buffer });
  try {
    const result = await parser.getText();
    const pages = result.pages ?? [];
    const chunks = pages.flatMap((page, index) => chunkText(page.text ?? "", index + 1));
    if (!chunks.length) throw new Error("No searchable text was found in the PDF.");
    return {
      sourceName: path.basename(pdfPath),
      pageCount: pages.length || null,
      chunks
    };
  } finally {
    await parser.destroy();
  }
}

export function searchKnowledge(knowledge, question, limit = 3) {
  const queryTokens = tokens(question);
  if (!queryTokens.length) return [];

  const documentFrequency = new Map(queryTokens.map((token) => [token, 0]));
  for (const chunk of knowledge.chunks) {
    const chunkTokens = new Set(tokens(chunk.text));
    for (const token of queryTokens) {
      if (chunkTokens.has(token)) documentFrequency.set(token, documentFrequency.get(token) + 1);
    }
  }

  return knowledge.chunks
    .map((chunk) => {
      const chunkTokens = new Set(tokens(chunk.text));
      const anchorTerms = queryTokens.filter((token) => DOMAIN_ANCHORS.has(token));
      const matchedAnchors = anchorTerms.filter((token) => chunkTokens.has(token));
      let score = queryTokens.reduce((total, token) => {
        if (!chunkTokens.has(token)) return total;
        const frequency = documentFrequency.get(token) || 0;
        const specificityBoost = DOMAIN_ANCHORS.has(token) ? 3 : 1;
        return total + specificityBoost * (Math.log((knowledge.chunks.length + 1) / (frequency + 1)) + 1);
      }, 0);
      if (anchorTerms.length && !matchedAnchors.length) score *= 0.2;
      return { ...chunk, score };
    })
    .filter((chunk) => chunk.score > 0)
    .sort((a, b) => b.score - a.score || a.page - b.page)
    .slice(0, limit);
}

