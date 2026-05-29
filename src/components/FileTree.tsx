import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { api } from "../lib/api";
import type { FileNode, Project } from "../types/app";

type Props = {
  project: Project;
  onOpenFile: (node: FileNode) => void;
};

type TreeNodeProps = {
  project: Project;
  node: FileNode;
  depth: number;
  onOpenFile: (node: FileNode) => void;
};

function DirectoryNode({ project, node, depth, onOpenFile }: TreeNodeProps) {
  const [children, setChildren] = useState<FileNode[]>([]);
  const [expanded, setExpanded] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!expanded || loaded || loading) return;

    setLoading(true);
    api.getFiles(project.id, node.relativePath)
      .then((result) => {
        setChildren(result);
        setLoaded(true);
      })
      .finally(() => setLoading(false));
  }, [expanded, loaded, loading, node.relativePath, project.id]);

  return (
    <div className="tree-node">
      <button
        className={`tree-row tree-row-folder ${depth > 0 ? "tree-row-nested" : ""}`}
        style={{ "--depth": depth } as CSSProperties & Record<"--depth", number>}
        onClick={() => setExpanded((value) => !value)}
        type="button"
      >
        <span className={`tree-caret ${expanded ? "expanded" : ""}`} />
        <span className="tree-icon tree-icon-folder" />
        <span className="tree-label">{node.name}</span>
        {loading && <span className="tree-meta">loading</span>}
      </button>

      {expanded && (
        <div className="tree-children">
          {children.map((child) =>
            child.type === "directory" ? (
              <DirectoryNode
                key={child.relativePath}
                project={project}
                node={child}
                depth={depth + 1}
                onOpenFile={onOpenFile}
              />
            ) : (
              <FileNodeRow
                key={child.relativePath}
                project={project}
                node={child}
                depth={depth + 1}
                onOpenFile={onOpenFile}
              />
            )
          )}
        </div>
      )}
    </div>
  );
}

function FileNodeRow({ node, depth, onOpenFile }: TreeNodeProps) {
  return (
    <button
      className={`tree-row tree-row-file ${depth > 0 ? "tree-row-nested" : ""}`}
      style={{ "--depth": depth } as CSSProperties & Record<"--depth", number>}
      onClick={() => onOpenFile(node)}
      type="button"
    >
      <span className="tree-caret tree-caret-placeholder" />
      <span className="tree-icon tree-icon-file" />
      <span className="tree-label">{node.name}</span>
    </button>
  );
}

export function FileTree({ project, onOpenFile }: Props) {
  const [nodes, setNodes] = useState<FileNode[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api.getFiles(project.id, "")
      .then((result) => {
        if (!cancelled) {
          setNodes(result);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [project.id]);

  return (
    <div className="file-tree">
      <div className="tree-root">
        <span className="tree-icon tree-icon-project" />
        <span className="tree-root-label">Project files</span>
        {loading && <span className="tree-meta">loading</span>}
      </div>
      <div className="tree-list">
        {nodes.map((node) =>
          node.type === "directory" ? (
            <DirectoryNode
              key={node.relativePath}
              project={project}
              node={node}
              depth={0}
              onOpenFile={onOpenFile}
            />
          ) : (
            <FileNodeRow
              key={node.relativePath}
              project={project}
              node={node}
              depth={0}
              onOpenFile={onOpenFile}
            />
          )
        )}
      </div>
    </div>
  );
}
