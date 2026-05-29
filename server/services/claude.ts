import { spawn, type ChildProcess } from "node:child_process";
import readline from "node:readline";
import WebSocket from "ws";
import { StorageService } from "./storage.js";
import { claudeCliPath } from "../utils/paths.js";
import type { ProjectRecord, SessionRecord, WsOutboundMessage } from "../types.js";

type ActiveRun = {
  child: ChildProcess;
  startedAt: number;
  output: string;
  assistantMessageId?: string;
  stopped: boolean;
};

export class ClaudeService {
  private runs = new Map<string, ActiveRun>();

  constructor(private storage: StorageService) {}

  stop(sessionId: string) {
    const run = this.runs.get(sessionId);
    if (!run) {
      return false;
    }

    run.stopped = true;
    run.child.kill();
    this.storage.updateSession(sessionId, { status: "stopped" });
    return true;
  }

  start(ws: WebSocket, project: ProjectRecord, session: SessionRecord, prompt: string) {
    if (this.runs.has(session.id)) {
      this.send(ws, {
        type: "chat:error",
        payload: {
          sessionId: session.id,
          message: "This session already has a running Claude process."
        }
      });
      return;
    }

    const currentSession = this.storage.getSession(session.id) ?? session;
    const args = [
      "-p",
      prompt,
      "--output-format",
      "stream-json",
      "--verbose",
      "--include-partial-messages"
    ];

    if (currentSession.claudeSessionId) {
      args.push("--resume", currentSession.claudeSessionId);
    }

    const child = spawn(claudeCliPath, args, {
      cwd: project.rootPath,
      shell: false,
      env: { ...process.env },
      stdio: ["ignore", "pipe", "pipe"]
    });

    const run: ActiveRun = {
      child,
      startedAt: Date.now(),
      output: "",
      stopped: false
    };
    this.runs.set(session.id, run);
    this.storage.createMessage({
      sessionId: session.id,
      role: "user",
      content: prompt
    });
    this.storage.updateSession(session.id, {
      status: "running",
      messageCount: (currentSession.messageCount ?? session.messageCount) + 1
    });

    this.send(ws, {
      type: "chat:event",
      payload: {
        sessionId: session.id,
        timestamp: new Date().toISOString(),
        status: currentSession.claudeSessionId ? "resuming" : "starting",
        event: {
          type: "system",
          subtype: currentSession.claudeSessionId ? "resume" : "start"
        }
      }
    });

    const stdout = readline.createInterface({ input: child.stdout });
    stdout.on("line", (line) => {
      if (!line.trim()) {
        return;
      }

      let event: Record<string, unknown>;
      try {
        event = JSON.parse(line) as Record<string, unknown>;
      } catch {
        this.sendEvent(ws, session.id, "stream", { raw: line });
        return;
      }

      const claudeSessionId = findClaudeSessionId(event);
      if (claudeSessionId) {
        this.storage.updateSession(session.id, { claudeSessionId });
      }

      const status = deriveStatus(event);
      this.sendEvent(ws, session.id, status, event);

      const delta = extractTextDelta(event, run.output);
      if (delta) {
        run.output += delta;
        if (!run.assistantMessageId) {
          const assistantMessage = this.storage.createMessage({
            sessionId: session.id,
            role: "assistant",
            content: run.output
          });
          run.assistantMessageId = assistantMessage.id;
        } else {
          this.storage.updateMessage(run.assistantMessageId, { content: run.output });
        }
        this.send(ws, {
          type: "chat:delta",
          payload: {
            sessionId: session.id,
            delta,
            fullText: run.output
          }
        });
      }
    });

    child.stderr.on("data", (chunk) => {
      const message = chunk.toString("utf8").trim();
      if (!message) {
        return;
      }
      this.sendEvent(ws, session.id, "stderr", { raw: message });
    });

    child.on("close", (code, signal) => {
      stdout.close();
      this.runs.delete(session.id);
      const status = run.stopped ? "stopped" : code === 0 ? "completed" : signal ? "stopped" : "failed";
      this.storage.updateSession(session.id, { status });
      this.sendEvent(ws, session.id, status, {
        type: "process",
        subtype: "close",
        exitCode: code,
        signal
      });
      this.send(ws, {
        type: "chat:done",
        payload: {
          sessionId: session.id,
          exitCode: code,
          durationMs: Date.now() - run.startedAt,
          status
        }
      });
    });

    child.on("error", (error) => {
      this.runs.delete(session.id);
      this.storage.updateSession(session.id, { status: "failed" });
      this.send(ws, {
        type: "chat:error",
        payload: {
          sessionId: session.id,
          message: error.message
        }
      });
    });
  }

  private sendEvent(
    ws: WebSocket,
    sessionId: string,
    status: string,
    event: Record<string, unknown>
  ) {
    this.send(ws, {
      type: "chat:event",
      payload: {
        sessionId,
        timestamp: new Date().toISOString(),
        status,
        event
      }
    });
  }

  private send(ws: WebSocket, payload: WsOutboundMessage) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }
}

function deriveStatus(event: Record<string, unknown>) {
  const type = typeof event.type === "string" ? event.type : "unknown";
  const subtype = typeof event.subtype === "string" ? event.subtype : "";

  if (type === "result" && event.is_error === true) return "failed";
  if (type === "system" && subtype === "init") return "initializing";
  if (type === "system" && subtype === "api_retry") return "retrying";
  if (type === "assistant" && typeof event.error === "string") return "failed";
  if (type === "assistant") return "responding";
  if (type === "user") return "submitted";
  if (type === "tool_use") return "tool-running";
  if (type === "result") return "completed";
  if (type === "error") return "failed";
  return type + (subtype ? `:${subtype}` : "");
}

function extractTextDelta(event: Record<string, unknown>, currentOutput: string) {
  const topLevelDelta = event.text_delta;
  if (typeof topLevelDelta === "string") {
    return topLevelDelta;
  }

  const delta = event.delta;
  if (delta && typeof delta === "object") {
    const text = (delta as { text?: unknown }).text;
    if (typeof text === "string") {
      return text;
    }
  }

  if (event.type !== "assistant") {
    return null;
  }

  const message = event.message;
  if (!message || typeof message !== "object") {
    return null;
  }

  const content = (message as { content?: unknown }).content;
  if (!Array.isArray(content)) {
    return null;
  }

  const text = content
    .map((part) => {
      if (!part || typeof part !== "object") {
        return "";
      }
      const textDelta = (part as { text_delta?: unknown }).text_delta;
      if (typeof textDelta === "string") {
        return textDelta;
      }
      const text = (part as { text?: unknown }).text;
      if (typeof text === "string") {
        return text;
      }
      return "";
    })
    .join("");

  if (!text) {
    return null;
  }

  return text.startsWith(currentOutput) ? text.slice(currentOutput.length) : text;
}

function findClaudeSessionId(event: Record<string, unknown>) {
  const direct = event.session_id;
  if (typeof direct === "string" && direct.trim()) {
    return direct;
  }

  const message = event.message;
  if (message && typeof message === "object") {
    const nested = (message as { session_id?: unknown }).session_id;
    if (typeof nested === "string" && nested.trim()) {
      return nested;
    }
  }

  return undefined;
}
