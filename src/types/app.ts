export type Project = {
  id: string;
  name: string;
  rootPath: string;
  createdAt: string;
  updatedAt: string;
};

export type Session = {
  id: string;
  projectId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  claudeSessionId?: string;
  model?: string;
  status?: string;
  messageCount: number;
};

export type FileNode = {
  name: string;
  relativePath: string;
  absolutePath: string;
  type: "file" | "directory";
  size: number;
  extension: string;
};

export type FilePreview = {
  type: "text" | "image";
  mimeType: string;
  content: string;
};

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
};

export type TimelineEvent = {
  id: string;
  sessionId: string;
  status: string;
  timestamp: string;
  event: Record<string, unknown>;
};
