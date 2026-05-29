export type ProjectRecord = {
  id: string;
  name: string;
  rootPath: string;
  createdAt: string;
  updatedAt: string;
};

export type SessionRecord = {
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

export type ChatMessageRecord = {
  id: string;
  sessionId: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  updatedAt: string;
};

export type AppState = {
  projects: ProjectRecord[];
  sessions: SessionRecord[];
};

export type MessageState = {
  messages: ChatMessageRecord[];
};

export type FileNode = {
  name: string;
  relativePath: string;
  absolutePath: string;
  type: "file" | "directory";
  size: number;
  extension: string;
};

export type WsInboundMessage =
  | {
      type: "chat:start";
      payload: {
        projectId: string;
        sessionId: string;
        prompt: string;
      };
    }
  | {
      type: "chat:stop";
      payload: {
        sessionId: string;
      };
    };

export type WsOutboundMessage =
  | {
      type: "chat:event";
      payload: {
        sessionId: string;
        timestamp: string;
        status: string;
        event: Record<string, unknown>;
      };
    }
  | {
      type: "chat:chunk";
      payload: {
        sessionId: string;
        delta: string;
        fullText: string;
      };
    }
  | {
      type: "chat:delta";
      payload: {
        sessionId: string;
        delta: string;
        fullText: string;
      };
    }
  | {
      type: "chat:done";
      payload: {
        sessionId: string;
        exitCode: number | null;
        durationMs: number;
        status: string;
      };
    }
  | {
      type: "chat:error";
      payload: {
        sessionId: string;
        message: string;
      };
    };
