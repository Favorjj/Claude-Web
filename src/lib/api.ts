import type { ChatMessage, FileNode, FilePreview, Project, Session } from "../types/app";

const baseUrl = "http://127.0.0.1:4174";

async function request<T>(input: string, init?: RequestInit): Promise<T> {
  const response = await fetch(baseUrl + input, {
    headers: {
      "Content-Type": "application/json"
    },
    ...init
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || "Request failed");
  }

  return (await response.json()) as T;
}

export const api = {
  getProjects: () => request<Project[]>("/api/projects"),
  createProject: (payload: { name: string; rootPath: string }) =>
    request<Project>("/api/projects", {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  getSessions: (projectId: string) => request<Session[]>(`/api/projects/${projectId}/sessions`),
  createSession: (projectId: string, title: string) =>
    request<Session>(`/api/projects/${projectId}/sessions`, {
      method: "POST",
      body: JSON.stringify({ title })
    }),
  getMessages: (sessionId: string) => request<ChatMessage[]>(`/api/sessions/${sessionId}/messages`),
  deleteMessages: (sessionId: string) =>
    request<{ deleted: number }>(`/api/sessions/${sessionId}/messages`, {
      method: "DELETE"
    }),
  getFiles: (projectId: string, relativePath = "") =>
    request<FileNode[]>(
      `/api/projects/${projectId}/files?path=${encodeURIComponent(relativePath)}`
    ),
  getFilePreview: (projectId: string, relativePath: string) =>
    request<FilePreview>(
      `/api/projects/${projectId}/file?path=${encodeURIComponent(relativePath)}`
    )
};

export function createChatSocket() {
  return new WebSocket("ws://127.0.0.1:4174/ws");
}
