import fs from "node:fs";
import path from "node:path";
import type { FileNode, ProjectRecord } from "../types.js";
import { ensureWithinRoot } from "../utils/paths.js";

const textExtensions = new Set([
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".json",
  ".md",
  ".txt",
  ".css",
  ".html",
  ".yml",
  ".yaml",
  ".xml",
  ".py",
  ".java",
  ".c",
  ".cpp",
  ".h",
  ".cs",
  ".go",
  ".rs",
  ".sh",
  ".ps1",
  ".toml"
]);

export function listProjectFiles(project: ProjectRecord, relativePath = ""): FileNode[] {
  const targetPath = path.resolve(project.rootPath, relativePath);
  if (!ensureWithinRoot(project.rootPath, targetPath)) {
    throw new Error("Path escapes the project root.");
  }

  const entries = fs.readdirSync(targetPath, { withFileTypes: true });
  return entries
    .filter((entry) => !entry.name.startsWith(".git"))
    .map((entry) => {
      const absolutePath = path.join(targetPath, entry.name);
      const stats = fs.statSync(absolutePath);
      const projectRelativePath = path.relative(project.rootPath, absolutePath);

      return {
        name: entry.name,
        relativePath: projectRelativePath,
        absolutePath,
        type: entry.isDirectory() ? "directory" : "file",
        size: stats.size,
        extension: path.extname(entry.name).toLowerCase()
      } satisfies FileNode;
    })
    .sort((a, b) => {
      if (a.type !== b.type) {
        return a.type === "directory" ? -1 : 1;
      }
      return a.name.localeCompare(b.name);
    });
}

export function readProjectFile(project: ProjectRecord, relativePath: string) {
  const absolutePath = path.resolve(project.rootPath, relativePath);
  if (!ensureWithinRoot(project.rootPath, absolutePath)) {
    throw new Error("Path escapes the project root.");
  }

  const stats = fs.statSync(absolutePath);
  if (stats.isDirectory()) {
    throw new Error("Directories cannot be previewed.");
  }

  const extension = path.extname(absolutePath).toLowerCase();
  const mimeType =
    extension === ".png"
      ? "image/png"
      : extension === ".jpg" || extension === ".jpeg"
        ? "image/jpeg"
        : extension === ".gif"
          ? "image/gif"
          : extension === ".webp"
            ? "image/webp"
            : "text/plain";

  if (mimeType.startsWith("image/")) {
    const buffer = fs.readFileSync(absolutePath);
    return {
      type: "image" as const,
      mimeType,
      content: buffer.toString("base64")
    };
  }

  const raw = fs.readFileSync(absolutePath, "utf8");
  return {
    type: textExtensions.has(extension) ? ("text" as const) : ("text" as const),
    mimeType,
    content: raw.slice(0, 200_000)
  };
}
