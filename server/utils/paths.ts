import fs from "node:fs";
import path from "node:path";

export const appRoot = path.resolve(process.cwd());
export const workspaceRoot = path.resolve(appRoot, "..");
export const dataDir = path.join(appRoot, "data");
export const stateFile = path.join(dataDir, "app-state.json");
export const historyDir = path.join(dataDir, "history");
export const messagesFile = path.join(historyDir, "messages.json");
const pathClaudeCliName = process.platform === "win32" ? "claude.cmd" : "claude";
const standardClaudeCliPath = path.join(
  appRoot,
  "node_modules",
  "@anthropic-ai",
  "claude-code",
  "bin",
  "claude.exe"
);
const nativeClaudeCliPath = path.join(
  appRoot,
  "node_modules",
  "@anthropic-ai",
  "claude-code",
  "node_modules",
  "@anthropic-ai",
  "claude-code-win32-x64",
  "claude.exe"
);
export const claudeCliPath =
  process.env.CLAUDE_WEB_CLI_PATH ||
  (fs.existsSync(standardClaudeCliPath)
    ? standardClaudeCliPath
    : fs.existsSync(nativeClaudeCliPath)
      ? nativeClaudeCliPath
      : pathClaudeCliName);

export function ensureDir(dirPath: string) {
  fs.mkdirSync(dirPath, { recursive: true });
}

export function ensureWithinRoot(rootPath: string, candidatePath: string) {
  const resolvedRoot = path.resolve(rootPath);
  const resolvedCandidate = path.resolve(candidatePath);
  const relative = path.relative(resolvedRoot, resolvedCandidate);
  return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
}
