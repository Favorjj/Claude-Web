import type { ChatMessage, FilePreview, Session, TimelineEvent } from "../types/app";

type Props = {
  session?: Session;
  projectPath?: string;
  messages: ChatMessage[];
  events: TimelineEvent[];
  preview?: {
    path: string;
    data: FilePreview;
  };
  onSelectMessage: (messageId: string) => void;
};

export function OutlinePanel({
  session,
  projectPath,
  messages,
  events,
  preview,
  onSelectMessage
}: Props) {
  return (
    <aside className="outline-panel">
      <section className="sidebar-card timeline-card">
        <h2>Context</h2>
        <dl className="context-grid">
          <div>
            <dt>Project</dt>
            <dd>{projectPath ?? "-"}</dd>
          </div>
          <div>
            <dt>Session</dt>
            <dd>{session?.id ?? "-"}</dd>
          </div>
          <div>
            <dt>Turns</dt>
            <dd>{messages.length}</dd>
          </div>
        </dl>
      </section>

      <section className="sidebar-card cli-states-card">
        <h2>Conversation line</h2>
        <div className="conversation-timeline">
          {messages.map((message, index) => (
            <button
              key={message.id}
              className={`timeline-node timeline-node-${message.role}`}
              onClick={() => onSelectMessage(message.id)}
              type="button"
            >
              <span className="timeline-dot" />
              <span className="timeline-index">{index + 1}</span>
              <span className="timeline-preview">
                <strong>{message.role === "user" ? "You" : "Claude"}</strong>
                <span>{message.content.slice(0, 150) || "(empty)"}</span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="sidebar-card">
        <h2>Recent CLI states</h2>
        <div className="outline-list">
          {events.slice(-3).map((event) => (
            <div key={event.id} className="outline-item">
              <strong>{formatCliStatus(event)}</strong>
              <p>{new Date(event.timestamp).toLocaleTimeString()}</p>
            </div>
          ))}
        </div>
      </section>

      {preview && (
        <section className="sidebar-card">
          <h2>File preview</h2>
          <p className="preview-path">{preview.path}</p>
          {preview.data.type === "image" ? (
            <img
              alt={preview.path}
              className="preview-image"
              src={`data:${preview.data.mimeType};base64,${preview.data.content}`}
            />
          ) : (
            <pre className="preview-text">{preview.data.content}</pre>
          )}
        </section>
      )}
    </aside>
  );
}

function formatCliStatus(event: TimelineEvent) {
  const attempt = event.event.attempt;
  const maxRetries = event.event.max_retries;
  if (event.status === "retrying" && typeof attempt === "number" && typeof maxRetries === "number") {
    return `retrying ${attempt}/${maxRetries}`;
  }
  return event.status;
}
