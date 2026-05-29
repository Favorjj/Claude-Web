import { useEffect, useMemo, useRef, useState } from "react";
import { v4 as uuidv4 } from "uuid";
import { Sidebar } from "./components/Sidebar";
import { ChatPane } from "./components/ChatPane";
import { OutlinePanel } from "./components/OutlinePanel";
import { api, createChatSocket } from "./lib/api";
import type {
  ChatMessage,
  FileNode,
  FilePreview,
  Project,
  Session,
  TimelineEvent
} from "./types/app";
import "./styles/app.css";

type MessageMap = Record<string, ChatMessage[]>;
type EventMap = Record<string, TimelineEvent[]>;

export default function App() {
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    return window.localStorage.getItem("claude-web-theme") === "dark" ? "dark" : "light";
  });
  const [projects, setProjects] = useState<Project[]>([]);
  const [sessionsByProject, setSessionsByProject] = useState<Record<string, Session[]>>({});
  const [selectedProjectId, setSelectedProjectId] = useState<string>();
  const [selectedSessionId, setSelectedSessionId] = useState<string>();
  const [messagesBySession, setMessagesBySession] = useState<MessageMap>({});
  const [eventsBySession, setEventsBySession] = useState<EventMap>({});
  const [preview, setPreview] = useState<{ path: string; data: FilePreview }>();
  const [error, setError] = useState<string>();
  const [targetMessageId, setTargetMessageId] = useState<string>();
  const socketRef = useRef<WebSocket | null>(null);

  const selectedProject = projects.find((project) => project.id === selectedProjectId);
  const selectedSession = useMemo(
    () => Object.values(sessionsByProject).flat().find((session) => session.id === selectedSessionId),
    [selectedSessionId, sessionsByProject]
  );
  const selectedMessages = selectedSessionId ? messagesBySession[selectedSessionId] ?? [] : [];
  const selectedEvents = selectedSessionId ? eventsBySession[selectedSessionId] ?? [] : [];
  const currentStatus =
    selectedEvents[selectedEvents.length - 1]?.status ?? selectedSession?.status ?? "idle";

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem("claude-web-theme", theme);
  }, [theme]);

  useEffect(() => {
    api.getProjects().then(async (loadedProjects) => {
      setProjects(loadedProjects);
      if (loadedProjects[0]) {
        setSelectedProjectId(loadedProjects[0].id);
      }

      const entries = await Promise.all(
        loadedProjects.map(async (project) => [project.id, await api.getSessions(project.id)] as const)
      );
      setSessionsByProject(Object.fromEntries(entries));
    }).catch((loadError) => {
      setError(loadError instanceof Error ? loadError.message : "Failed to load projects");
    });
  }, []);

  useEffect(() => {
    const socket = createChatSocket();
    socketRef.current = socket;

    socket.addEventListener("message", (event) => {
      const message = JSON.parse(event.data) as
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
              status?: string;
            };
          }
        | {
            type: "chat:error";
            payload: {
              sessionId: string;
              message: string;
            };
          };

      if (message.type === "chat:event") {
        setSessionsByProject((current) => updateSessionMap(current, message.payload.sessionId, {
          status: message.payload.status
        }));
        setEventsBySession((current) => {
          const list = current[message.payload.sessionId] ?? [];
          return {
            ...current,
            [message.payload.sessionId]: [
              ...list,
              {
                id: uuidv4(),
                ...message.payload
              }
            ]
          };
        });
      }

      if (message.type === "chat:chunk" || message.type === "chat:delta") {
        setMessagesBySession((current) => {
          const list = current[message.payload.sessionId] ?? [];
          const last = list[list.length - 1];
          if (last?.role === "assistant") {
            return {
              ...current,
              [message.payload.sessionId]: [
                ...list.slice(0, -1),
                { ...last, content: message.payload.fullText }
              ]
            };
          }

          return {
            ...current,
            [message.payload.sessionId]: [
              ...list,
              {
                id: uuidv4(),
                role: "assistant",
                content: message.payload.fullText,
                createdAt: new Date().toISOString()
              }
            ]
          };
        });
      }

      if (message.type === "chat:error") {
        setSessionsByProject((current) =>
          updateSessionMap(current, message.payload.sessionId, { status: "failed" })
        );
        setEventsBySession((current) => {
          const list = current[message.payload.sessionId] ?? [];
          return {
            ...current,
            [message.payload.sessionId]: [
              ...list,
              {
                id: uuidv4(),
                sessionId: message.payload.sessionId,
                status: "failed",
                timestamp: new Date().toISOString(),
                event: { message: message.payload.message }
              }
            ]
          };
        });
      }

      if (message.type === "chat:done") {
        setSessionsByProject((current) =>
          updateSessionMap(current, message.payload.sessionId, {
            status: message.payload.status ?? "completed"
          })
        );
      }
    });

    return () => socket.close();
  }, []);

  useEffect(() => {
    if (!selectedSessionId || messagesBySession[selectedSessionId]) {
      return;
    }

    api.getMessages(selectedSessionId).then((messages) => {
      setMessagesBySession((current) => ({ ...current, [selectedSessionId]: messages }));
    }).catch((loadError) => {
      setError(loadError instanceof Error ? loadError.message : "Failed to load chat history");
    });
  }, [messagesBySession, selectedSessionId]);

  async function refreshSessions(projectId: string) {
    const sessions = await api.getSessions(projectId);
    setSessionsByProject((current) => ({ ...current, [projectId]: sessions }));
  }

  async function handleCreateProject(name: string, rootPath: string) {
    try {
      setError(undefined);
      const project = await api.createProject({ name, rootPath });
      setProjects((current) => {
        const withoutDuplicate = current.filter((item) => item.id !== project.id);
        return [...withoutDuplicate, project].sort((a, b) => a.name.localeCompare(b.name));
      });
      setSelectedProjectId(project.id);
      await refreshSessions(project.id);
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Failed to create project");
    }
  }

  async function handleCreateSession(projectId: string, title: string) {
    try {
      setError(undefined);
      const session = await api.createSession(projectId, title);
      setSessionsByProject((current) => ({
        ...current,
        [projectId]: [session, ...(current[projectId] ?? [])]
      }));
      setSelectedProjectId(projectId);
      setSelectedSessionId(session.id);
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Failed to create chat");
    }
  }

  function handleSend(prompt: string) {
    if (!selectedProjectId || !selectedSessionId || !socketRef.current) {
      setError("Select a project and create a chat before sending a message.");
      return;
    }

    if (socketRef.current.readyState !== WebSocket.OPEN) {
      setError("Chat connection is not ready. Refresh the page after the backend starts.");
      return;
    }

    setError(undefined);

    setMessagesBySession((current) => ({
      ...current,
      [selectedSessionId]: [
        ...(current[selectedSessionId] ?? []),
        {
          id: uuidv4(),
          role: "user",
          content: prompt,
          createdAt: new Date().toISOString()
        }
      ]
    }));

    socketRef.current.send(
      JSON.stringify({
        type: "chat:start",
        payload: {
          projectId: selectedProjectId,
          sessionId: selectedSessionId,
          prompt
        }
      })
    );
  }

  async function handleDeleteHistory(sessionId: string) {
    const confirmed = window.confirm("Delete the saved message history for this chat?");
    if (!confirmed) return;

    try {
      setError(undefined);
      await api.deleteMessages(sessionId);
      setMessagesBySession((current) => ({ ...current, [sessionId]: [] }));
      setEventsBySession((current) => ({ ...current, [sessionId]: [] }));
      setSessionsByProject((current) =>
        updateSessionMap(current, sessionId, { messageCount: 0, status: "idle" })
      );
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Failed to delete history");
    }
  }

  function handleStop() {
    if (!selectedSessionId || !socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) return;
    socketRef.current.send(
      JSON.stringify({
        type: "chat:stop",
        payload: { sessionId: selectedSessionId }
      })
    );
  }

  async function handleOpenFile(node: FileNode) {
    if (!selectedProjectId) return;
    try {
      setError(undefined);
      const data = await api.getFilePreview(selectedProjectId, node.relativePath);
      setPreview({ path: node.relativePath, data });
    } catch (previewError) {
      setError(previewError instanceof Error ? previewError.message : "Failed to preview file");
    }
  }

  return (
    <div className="app-shell">
      {error && <div className="toast-error">{error}</div>}
      <Sidebar
        theme={theme}
        projects={projects}
        sessionsByProject={sessionsByProject}
        selectedProjectId={selectedProjectId}
        selectedSessionId={selectedSessionId}
        onSelectProject={setSelectedProjectId}
        onSelectSession={setSelectedSessionId}
        onCreateProject={handleCreateProject}
        onCreateSession={handleCreateSession}
        onOpenFile={handleOpenFile}
        onDeleteHistory={handleDeleteHistory}
        onToggleTheme={() => setTheme((current) => (current === "light" ? "dark" : "light"))}
      />
      <ChatPane
        session={selectedSession}
        projectName={selectedProject?.name}
        messages={selectedMessages}
        status={currentStatus}
        events={selectedEvents}
        targetMessageId={targetMessageId}
        onSend={handleSend}
        onStop={handleStop}
      />
      <OutlinePanel
        session={selectedSession}
        projectPath={selectedProject?.rootPath}
        messages={selectedMessages}
        events={selectedEvents}
        preview={preview}
        onSelectMessage={setTargetMessageId}
      />
    </div>
  );
}

function updateSessionMap(
  state: Record<string, Session[]>,
  sessionId: string,
  patch: Partial<Session>
) {
  const next = { ...state };
  for (const projectId of Object.keys(next)) {
    next[projectId] = next[projectId].map((session) =>
      session.id === sessionId ? { ...session, ...patch } : session
    );
  }
  return next;
}
