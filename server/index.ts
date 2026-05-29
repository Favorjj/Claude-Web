import express from "express";
import cors from "cors";
import fs from "node:fs";
import path from "node:path";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { WebSocketServer } from "ws";
import { StorageService } from "./services/storage.js";
import { listProjectFiles, readProjectFile } from "./services/files.js";
import { ClaudeService } from "./services/claude.js";
import { appRoot } from "./utils/paths.js";
import type { WsInboundMessage } from "./types.js";

const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server, path: "/ws" });
const storage = new StorageService();
const claudeService = new ClaudeService(storage);
const port = Number(process.env.PORT ?? 4174);

app.use(cors());
app.use(express.json({ limit: "1mb" }));

app.get("/api/projects", (_req, res) => {
  res.json(storage.getProjects());
});

app.post("/api/projects", (req, res) => {
  const { name, rootPath } = req.body as { name?: string; rootPath?: string };
  if (!name || !rootPath) {
    res.status(400).json({ message: "name and rootPath are required." });
    return;
  }

  if (!fs.existsSync(rootPath) || !fs.statSync(rootPath).isDirectory()) {
    res.status(400).json({ message: "rootPath must point to an existing directory." });
    return;
  }

  const project = storage.createProject(name, rootPath);
  res.status(201).json(project);
});

app.get("/api/projects/:id/sessions", (req, res) => {
  const project = storage.getProject(req.params.id);
  if (!project) {
    res.status(404).json({ message: "Project not found." });
    return;
  }
  res.json(storage.getSessions(project.id));
});

app.post("/api/projects/:id/sessions", (req, res) => {
  const project = storage.getProject(req.params.id);
  if (!project) {
    res.status(404).json({ message: "Project not found." });
    return;
  }

  const { title } = req.body as { title?: string };
  const session = storage.createSession(project.id, title?.trim() || "New session");
  res.status(201).json(session);
});

app.get("/api/sessions/:id/messages", (req, res) => {
  const session = storage.getSession(req.params.id);
  if (!session) {
    res.status(404).json({ message: "Session not found." });
    return;
  }

  res.json(storage.getMessages(session.id));
});

app.delete("/api/sessions/:id/messages", (req, res) => {
  const session = storage.getSession(req.params.id);
  if (!session) {
    res.status(404).json({ message: "Session not found." });
    return;
  }

  const deleted = storage.deleteMessages(session.id);
  storage.updateSession(session.id, {
    messageCount: 0,
    status: "idle"
  });
  res.json({ deleted });
});

app.get("/api/projects/:id/files", (req, res) => {
  const project = storage.getProject(req.params.id);
  if (!project) {
    res.status(404).json({ message: "Project not found." });
    return;
  }

  const relativePath = typeof req.query.path === "string" ? req.query.path : "";
  try {
    res.json(listProjectFiles(project, relativePath));
  } catch (error) {
    res.status(400).json({ message: (error as Error).message });
  }
});

app.get("/api/projects/:id/file", (req, res) => {
  const project = storage.getProject(req.params.id);
  if (!project) {
    res.status(404).json({ message: "Project not found." });
    return;
  }

  const relativePath = typeof req.query.path === "string" ? req.query.path : "";
  if (!relativePath) {
    res.status(400).json({ message: "path query is required." });
    return;
  }

  try {
    res.json(readProjectFile(project, relativePath));
  } catch (error) {
    res.status(400).json({ message: (error as Error).message });
  }
});

const clientDist = path.join(appRoot, "dist");
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get("*", (_req, res) => {
    res.sendFile(path.join(clientDist, "index.html"));
  });
}

wss.on("connection", (ws) => {
  ws.on("message", (raw) => {
    try {
      const message = JSON.parse(raw.toString("utf8")) as WsInboundMessage;

      if (message.type === "chat:stop") {
        claudeService.stop(message.payload.sessionId);
        return;
      }

      if (message.type === "chat:start") {
        const project = storage.getProject(message.payload.projectId);
        const session = storage.getSession(message.payload.sessionId);
        if (!project || !session) {
          ws.send(
            JSON.stringify({
              type: "chat:error",
              payload: {
                sessionId: message.payload.sessionId,
                message: "Project or session not found."
              }
            })
          );
          return;
        }

        claudeService.start(ws, project, session, message.payload.prompt);
      }
    } catch (error) {
      ws.send(
        JSON.stringify({
          type: "chat:error",
          payload: {
            sessionId: "",
            message: (error as Error).message
          }
        })
      );
    }
  });
});

wss.on("error", (error) => {
  if ("code" in error && error.code === "EADDRINUSE") {
    console.log(`Claude Web backend is already running on http://127.0.0.1:${port}`);
    process.exit(0);
  }

  throw error;
});

server.on("error", (error) => {
  if ("code" in error && error.code === "EADDRINUSE") {
    console.log(`Claude Web backend is already running on http://127.0.0.1:${port}`);
    process.exit(0);
  }

  throw error;
});

server.listen(port, "127.0.0.1", () => {
  const address = server.address() as AddressInfo | null;
  const activePort = address?.port ?? port;
  console.log(`Claude Web server listening on http://127.0.0.1:${activePort}`);
});
