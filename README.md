# Claude Web

Claude Web is a local web UI wrapper for an already configured Claude Code CLI.

It does not include provider, model, token, API key, or VSCode Claude Code configuration. The app only calls the local `claude` command and inherits the user's existing CLI configuration.

## Requirements

- Windows
- Node.js installed
- Claude Code CLI installed and already configured
- Running `claude` in a normal terminal should work before using this web UI

## Install

This shared folder includes `node_modules`, so on Windows you can usually start it directly.

If startup fails because dependencies are missing or incompatible, open a terminal in this folder and run:

```powershell
npm install
```

## Start

Run:

```powershell
npm run dev
```

Then open:

```text
http://127.0.0.1:5173
```

The backend uses:

```text
http://127.0.0.1:4174
```

Keep the terminal open while using the web app. Press `Ctrl + C` in the terminal to stop it.

## Desktop Shortcut

After running `npm install`, you can create a desktop shortcut:

```powershell
.\scripts\create-desktop-shortcut.cmd
```

Then double-click `Claude Web` on the desktop. It will start `npm run dev` and open the web page automatically.

## Privacy

This shared package intentionally excludes local runtime data:

- `data/`
- chat history
- project metadata
- local handoff/status notes

Do not add Claude API keys, provider settings, model names, or VSCode Claude Code settings to this project. Configure Claude Code separately on each user's machine.

## Notes

- The web app stores its own local UI metadata under `data/` after it runs.
- Chat history is saved locally under `data/history/messages.json`.
- Clearing chat history in the UI only clears this web app's saved messages. It does not modify Claude Code configuration.
