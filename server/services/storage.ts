import fs from "node:fs";
import path from "node:path";
import { v4 as uuidv4 } from "uuid";
import type { AppState, ChatMessageRecord, MessageState, ProjectRecord, SessionRecord } from "../types.js";
import { ensureDir, messagesFile, stateFile } from "../utils/paths.js";

const defaultState: AppState = {
  projects: [],
  sessions: []
};

const defaultMessageState: MessageState = {
  messages: []
};

export class StorageService {
  private state: AppState;
  private messageState: MessageState;

  constructor() {
    ensureDir(path.dirname(stateFile));
    ensureDir(path.dirname(messagesFile));
    this.state = this.readState();
    this.messageState = this.readMessageState();
  }

  private readState() {
    if (!fs.existsSync(stateFile)) {
      fs.writeFileSync(stateFile, JSON.stringify(defaultState, null, 2), "utf8");
      return structuredClone(defaultState);
    }

    const raw = fs.readFileSync(stateFile, "utf8");
    return { ...defaultState, ...JSON.parse(raw) } as AppState;
  }

  private persist() {
    fs.writeFileSync(stateFile, JSON.stringify(this.state, null, 2), "utf8");
  }

  private readMessageState() {
    if (!fs.existsSync(messagesFile)) {
      fs.writeFileSync(messagesFile, JSON.stringify(defaultMessageState, null, 2), "utf8");
      return structuredClone(defaultMessageState);
    }

    const raw = fs.readFileSync(messagesFile, "utf8");
    return { ...defaultMessageState, ...JSON.parse(raw) } as MessageState;
  }

  private persistMessages() {
    fs.writeFileSync(messagesFile, JSON.stringify(this.messageState, null, 2), "utf8");
  }

  getProjects() {
    return [...this.state.projects].sort((a, b) => a.name.localeCompare(b.name));
  }

  getProject(projectId: string) {
    return this.state.projects.find((project) => project.id === projectId);
  }

  createProject(name: string, rootPath: string) {
    const now = new Date().toISOString();
    const existing = this.state.projects.find(
      (project) => path.resolve(project.rootPath) === path.resolve(rootPath)
    );

    if (existing) {
      return existing;
    }

    const project: ProjectRecord = {
      id: uuidv4(),
      name,
      rootPath,
      createdAt: now,
      updatedAt: now
    };

    this.state.projects.push(project);
    this.persist();
    return project;
  }

  getSessions(projectId: string) {
    return this.state.sessions
      .filter((session) => session.projectId === projectId)
      .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  }

  getSession(sessionId: string) {
    return this.state.sessions.find((session) => session.id === sessionId);
  }

  createSession(projectId: string, title: string) {
    const now = new Date().toISOString();
    const session: SessionRecord = {
      id: uuidv4(),
      projectId,
      title,
      createdAt: now,
      updatedAt: now,
      messageCount: 0,
      status: "idle"
    };

    this.state.sessions.push(session);
    this.persist();
    return session;
  }

  updateSession(sessionId: string, patch: Partial<SessionRecord>) {
    const session = this.getSession(sessionId);
    if (!session) {
      return undefined;
    }

    Object.assign(session, patch, { updatedAt: new Date().toISOString() });
    this.persist();
    return session;
  }

  getMessages(sessionId: string) {
    return this.messageState.messages
      .filter((message) => message.sessionId === sessionId)
      .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  }

  createMessage(payload: {
    sessionId: string;
    role: ChatMessageRecord["role"];
    content: string;
  }) {
    const now = new Date().toISOString();
    const message: ChatMessageRecord = {
      id: uuidv4(),
      sessionId: payload.sessionId,
      role: payload.role,
      content: payload.content,
      createdAt: now,
      updatedAt: now
    };

    this.messageState.messages.push(message);
    this.persistMessages();
    return message;
  }

  updateMessage(messageId: string, patch: Partial<Pick<ChatMessageRecord, "content">>) {
    const message = this.messageState.messages.find((item) => item.id === messageId);
    if (!message) {
      return undefined;
    }

    Object.assign(message, patch, { updatedAt: new Date().toISOString() });
    this.persistMessages();
    return message;
  }

  deleteMessages(sessionId: string) {
    const before = this.messageState.messages.length;
    this.messageState.messages = this.messageState.messages.filter(
      (message) => message.sessionId !== sessionId
    );
    this.persistMessages();
    return before - this.messageState.messages.length;
  }
}
