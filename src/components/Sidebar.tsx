import { useMemo, useState } from "react";
import type { FileNode, Project, Session } from "../types/app";
import { FileTree } from "./FileTree";

type Props = {
  theme: "light" | "dark";
  projects: Project[];
  sessionsByProject: Record<string, Session[]>;
  selectedProjectId?: string;
  selectedSessionId?: string;
  onSelectProject: (projectId: string) => void;
  onSelectSession: (sessionId: string) => void;
  onCreateProject: (name: string, rootPath: string) => Promise<void>;
  onCreateSession: (projectId: string, title: string) => Promise<void>;
  onOpenFile: (node: FileNode) => void;
  onDeleteHistory: (sessionId: string) => Promise<void>;
  onToggleTheme: () => void;
};

export function Sidebar(props: Props) {
  const {
    projects,
    theme,
    sessionsByProject,
    selectedProjectId,
    selectedSessionId,
    onSelectProject,
    onSelectSession,
    onCreateProject,
    onCreateSession,
    onOpenFile,
    onDeleteHistory,
    onToggleTheme
  } = props;

  const [search, setSearch] = useState("");
  const [newProjectName, setNewProjectName] = useState("");
  const [newProjectPath, setNewProjectPath] = useState("");
  const [sessionTitle, setSessionTitle] = useState("");
  const filteredProjects = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    if (!keyword) return projects;
    return projects.filter(
      (project) =>
        project.name.toLowerCase().includes(keyword) ||
        project.rootPath.toLowerCase().includes(keyword)
    );
  }, [projects, search]);

  return (
    <aside className="sidebar">
      <div className="brand">
        <div>
          <p className="eyebrow">Local workbench</p>
          <h1>Claude Web</h1>
        </div>
        <button className="theme-toggle" onClick={onToggleTheme} type="button">
          {theme === "light" ? "Dark" : "Light"}
        </button>
      </div>

      <input
        className="search"
        placeholder="Search projects"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />

      <section className="sidebar-card">
        <h2>Add project</h2>
        <input
          placeholder="Display name"
          value={newProjectName}
          onChange={(event) => setNewProjectName(event.target.value)}
        />
        <input
          placeholder="D:\\path\\to\\project"
          value={newProjectPath}
          onChange={(event) => setNewProjectPath(event.target.value)}
        />
        <button
          onClick={async () => {
            if (!newProjectName || !newProjectPath) return;
            await onCreateProject(newProjectName, newProjectPath);
            setNewProjectName("");
            setNewProjectPath("");
          }}
        >
          New project
        </button>
      </section>

      <div className="project-list">
        {filteredProjects.map((project) => {
          const isActive = selectedProjectId === project.id;
          const sessions = sessionsByProject[project.id] ?? [];
          return (
            <details key={project.id} className="project-card" open={isActive}>
              <summary onClick={() => onSelectProject(project.id)}>
                <div className="project-summary">
                  <span className="project-icon" />
                  <strong>{project.name}</strong>
                  <span>{sessions.length} chats</span>
                </div>
              </summary>

              <div className="project-actions">
                <input
                  placeholder="New chat title"
                  value={isActive ? sessionTitle : ""}
                  onChange={(event) => setSessionTitle(event.target.value)}
                />
                <button onClick={() => onCreateSession(project.id, sessionTitle || "New session")}>
                  New chat
                </button>
              </div>

              <div className="session-list">
                {sessions.map((session) => (
                  <div
                    key={session.id}
                    className={selectedSessionId === session.id ? "session-row active" : "session-row"}
                  >
                    <button
                      className="session"
                      onClick={() => {
                        onSelectProject(project.id);
                        onSelectSession(session.id);
                      }}
                      type="button"
                    >
                      <span>{session.title}</span>
                      <small>{session.status ?? "idle"}</small>
                    </button>
                    <button
                      className="session-delete"
                      title="Delete saved history"
                      onClick={() => onDeleteHistory(session.id)}
                      type="button"
                    >
                      Clear
                    </button>
                  </div>
                ))}
              </div>

              {isActive && <FileTree project={project} onOpenFile={onOpenFile} />}
            </details>
          );
        })}
      </div>
    </aside>
  );
}
