export interface KnowledgeDocumentMeta {
  id: string;
  filename: string;
  title: string;
  sizeBytes: number;
  updatedAt: string;
}

export interface KnowledgeDocument extends KnowledgeDocumentMeta {
  content: string;
}

export interface KnowledgeMatch {
  docId: string;
  title: string;
  filename: string;
  snippet: string;
  score: number;
}
