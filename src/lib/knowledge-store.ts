import { getCloudflareContext } from "@opennextjs/cloudflare";
import type {
  KnowledgeDocument,
  KnowledgeDocumentMeta,
  KnowledgeMatch,
} from "@/types/knowledge";

const INDEX_KEY = "kb:index";
const DOC_PREFIX = "kb:doc:";

export const MAX_DOCUMENT_BYTES = 200 * 1024; // 200 KB per text file
export const MAX_DOCUMENTS = 50;
const MAX_TOTAL_CONTEXT_CHARS = 8000;
const CHUNK_TARGET_CHARS = 900;

interface KVNamespaceLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
  delete(key: string): Promise<void>;
}

async function getKvBinding(): Promise<KVNamespaceLike | null> {
  try {
    const { env } = await getCloudflareContext({ async: true });
    const record = env as Record<string, unknown> | undefined;
    const binding = record?.KNOWLEDGE_KV;
    if (
      binding &&
      typeof binding === "object" &&
      "get" in binding &&
      "put" in binding &&
      "delete" in binding
    ) {
      return binding as KVNamespaceLike;
    }
    return null;
  } catch {
    return null;
  }
}

export async function isKnowledgeStoreConfigured(): Promise<boolean> {
  const kv = await getKvBinding();
  return kv !== null;
}

async function requireKv(): Promise<KVNamespaceLike> {
  const kv = await getKvBinding();
  if (!kv) {
    throw new Error(
      "ยังไม่ได้เชื่อมต่อ Cloudflare KV binding ชื่อ KNOWLEDGE_KV บน Worker"
    );
  }
  return kv;
}

function makeDocId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function sanitizeFilename(raw: string): string {
  const base = raw.replace(/[/\\]/g, "_").trim();
  if (!base) return "document.txt";
  const lower = base.toLowerCase();
  if (!lower.endsWith(".txt") && !lower.endsWith(".md")) {
    return `${base.slice(0, 80)}.txt`;
  }
  return base.slice(0, 100);
}

export function deriveTitle(filename: string, customTitle?: string): string {
  const trimmed = customTitle?.trim();
  if (trimmed) return trimmed.slice(0, 120);
  return filename.replace(/\.(txt|md)$/i, "").trim().slice(0, 120) || "เอกสารองค์กร";
}

export async function listDocuments(): Promise<KnowledgeDocumentMeta[]> {
  const kv = await getKvBinding();
  if (!kv) return [];
  const raw = await kv.get(INDEX_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as KnowledgeDocumentMeta[];
    if (!Array.isArray(parsed)) return [];
    return parsed.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch {
    return [];
  }
}

async function saveIndex(kv: KVNamespaceLike, items: KnowledgeDocumentMeta[]): Promise<void> {
  await kv.put(INDEX_KEY, JSON.stringify(items));
}

export async function getDocument(id: string): Promise<KnowledgeDocument | null> {
  const kv = await requireKv();
  const list = await listDocuments();
  const meta = list.find((d) => d.id === id);
  if (!meta) return null;
  const content = (await kv.get(`${DOC_PREFIX}${id}`)) ?? "";
  return { ...meta, content };
}

export async function createDocument(input: {
  filename: string;
  title?: string;
  content: string;
}): Promise<KnowledgeDocumentMeta> {
  const kv = await requireKv();
  const existing = await listDocuments();
  if (existing.length >= MAX_DOCUMENTS) {
    throw new Error(`สามารถเก็บเอกสารได้สูงสุด ${MAX_DOCUMENTS} ไฟล์ กรุณาลบไฟล์เก่าก่อน`);
  }

  const content = input.content.replace(/\r\n/g, "\n").trim();
  if (!content) {
    throw new Error("เนื้อหาไฟล์ต้องไม่ว่างเปล่า");
  }

  const sizeBytes = new TextEncoder().encode(content).byteLength;
  if (sizeBytes > MAX_DOCUMENT_BYTES) {
    throw new Error(
      `ไฟล์มีขนาดใหญ่เกินกำหนด (สูงสุด ${Math.round(MAX_DOCUMENT_BYTES / 1024)} KB ต่อไฟล์)`
    );
  }

  const filename = sanitizeFilename(input.filename);
  const meta: KnowledgeDocumentMeta = {
    id: makeDocId(),
    filename,
    title: deriveTitle(filename, input.title),
    sizeBytes,
    updatedAt: new Date().toISOString(),
  };

  await kv.put(`${DOC_PREFIX}${meta.id}`, content);
  await saveIndex(kv, [meta, ...existing]);
  return meta;
}

export async function updateDocument(
  id: string,
  input: { title?: string; filename?: string; content: string }
): Promise<KnowledgeDocumentMeta | null> {
  const kv = await requireKv();
  const existing = await listDocuments();
  const idx = existing.findIndex((d) => d.id === id);
  if (idx === -1) return null;

  const content = input.content.replace(/\r\n/g, "\n").trim();
  if (!content) {
    throw new Error("เนื้อหาไฟล์ต้องไม่ว่างเปล่า");
  }

  const sizeBytes = new TextEncoder().encode(content).byteLength;
  if (sizeBytes > MAX_DOCUMENT_BYTES) {
    throw new Error(
      `ไฟล์มีขนาดใหญ่เกินกำหนด (สูงสุด ${Math.round(MAX_DOCUMENT_BYTES / 1024)} KB ต่อไฟล์)`
    );
  }

  const current = existing[idx]!;
  const filename = input.filename ? sanitizeFilename(input.filename) : current.filename;
  const updated: KnowledgeDocumentMeta = {
    ...current,
    filename,
    title: deriveTitle(filename, input.title ?? current.title),
    sizeBytes,
    updatedAt: new Date().toISOString(),
  };

  await kv.put(`${DOC_PREFIX}${id}`, content);
  const nextList = [...existing];
  nextList[idx] = updated;
  await saveIndex(kv, nextList);
  return updated;
}

export async function deleteDocument(id: string): Promise<boolean> {
  const kv = await requireKv();
  const existing = await listDocuments();
  const nextList = existing.filter((d) => d.id !== id);
  if (nextList.length === existing.length) return false;

  await kv.delete(`${DOC_PREFIX}${id}`);
  await saveIndex(kv, nextList);
  return true;
}

function splitIntoChunks(text: string): string[] {
  const sections = text
    .split(/\n{2,}|(?=^#{1,3}\s)/m)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let buffer = "";

  for (const section of sections) {
    if (!buffer) {
      buffer = section;
      continue;
    }
    if (buffer.length + section.length + 2 <= CHUNK_TARGET_CHARS) {
      buffer = `${buffer}\n\n${section}`;
    } else {
      chunks.push(buffer);
      buffer = section;
    }
  }
  if (buffer) chunks.push(buffer);

  // If a single chunk is very long, slice it safely.
  const finalChunks: string[] = [];
  for (const ch of chunks) {
    if (ch.length <= CHUNK_TARGET_CHARS * 1.5) {
      finalChunks.push(ch);
    } else {
      for (let i = 0; i < ch.length; i += CHUNK_TARGET_CHARS) {
        finalChunks.push(ch.slice(i, i + CHUNK_TARGET_CHARS));
      }
    }
  }
  return finalChunks;
}

function extractQueryTerms(query: string): string[] {
  const cleaned = query
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]+/gu, " ")
    .trim();
  const rawTokens = cleaned.split(/\s+/).filter((t) => t.length >= 2);
  const unique = new Set(rawTokens);
  // Add short 4-char Thai sliding windows only if query has long continuous Thai text
  for (const token of rawTokens) {
    if (/[\u0E00-\u0E7F]/.test(token) && token.length >= 6) {
      for (let i = 0; i <= token.length - 4; i += 2) {
        unique.add(token.slice(i, i + 4));
      }
    }
  }
  return Array.from(unique).slice(0, 24);
}

/**
 * Searches uploaded organization text files stored in Cloudflare KV.
 * Returns empty results safely when KV is not yet bound or empty.
 */
export async function searchKnowledge(query: string): Promise<{
  matches: KnowledgeMatch[];
  contextText: string;
  matchedTitles: string[];
}> {
  const kv = await getKvBinding();
  if (!kv) {
    return { matches: [], contextText: "", matchedTitles: [] };
  }

  const docs = await listDocuments();
  if (docs.length === 0) {
    return { matches: [], contextText: "", matchedTitles: [] };
  }

  const terms = extractQueryTerms(query);
  const scored: KnowledgeMatch[] = [];

  const contents = await Promise.all(
    docs.map(async (meta) => ({
      meta,
      content: (await kv.get(`${DOC_PREFIX}${meta.id}`)) ?? "",
    }))
  );

  let totalChars = 0;
  for (const item of contents) totalChars += item.content.length;

  // If total org knowledge is small, include it all so Gemini never misses relevant Thai phrasing!
  if (totalChars <= MAX_TOTAL_CONTEXT_CHARS) {
    const nonEmpty = contents.filter((c) => c.content.trim().length > 0);
    const contextText = nonEmpty
      .map((c) => `### เอกสาร: ${c.meta.title} (${c.meta.filename})\n${c.content}`)
      .join("\n\n---\n\n");
    return {
      matches: nonEmpty.map((c) => ({
        docId: c.meta.id,
        title: c.meta.title,
        filename: c.meta.filename,
        snippet: c.content.slice(0, 400),
        score: 1,
      })),
      contextText,
      matchedTitles: nonEmpty.map((c) => c.meta.title),
    };
  }

  // Otherwise rank chunks by keyword overlap.
  for (const { meta, content } of contents) {
    if (!content.trim()) continue;
    const titleLower = `${meta.title} ${meta.filename}`.toLowerCase();
    const chunks = splitIntoChunks(content);

    for (const chunk of chunks) {
      const lower = chunk.toLowerCase();
      let score = 0;
      for (const term of terms) {
        if (lower.includes(term)) score += 2;
        if (titleLower.includes(term)) score += 3;
      }
      if (score > 0) {
        scored.push({
          docId: meta.id,
          title: meta.title,
          filename: meta.filename,
          snippet: chunk,
          score,
        });
      }
    }
  }

  scored.sort((a, b) => b.score - a.score);

  const selected: KnowledgeMatch[] = [];
  let usedChars = 0;
  for (const m of scored) {
    if (usedChars + m.snippet.length > MAX_TOTAL_CONTEXT_CHARS) continue;
    selected.push(m);
    usedChars += m.snippet.length;
    if (selected.length >= 6) break;
  }

  const matchedTitles = Array.from(new Set(selected.map((s) => s.title)));
  const contextText = selected
    .map((m) => `### เอกสาร: ${m.title} (${m.filename})\n${m.snippet}`)
    .join("\n\n---\n\n");

  return { matches: selected, contextText, matchedTitles };
}
