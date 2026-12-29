# AI Panel

**Claude Code, Codex and Gemini in one desktop app.**

English · [Türkçe](README.tr.md)

Pick a project, press start, and work with your AI agent in a real terminal, without memorizing commands. Free, with public source code, for Windows and macOS.

> Unofficial project. Not affiliated with, endorsed by or sponsored by Anthropic, OpenAI or Google.
>
> **Note:** The ChatGPT (Codex) and Gemini sections have not been tested yet and may not work as expected.

![AI Panel home screen](docs/images/home-dark.jpg)

## Three assistants, one window

Switch between Claude, ChatGPT and Gemini with the rings at the top left (Ctrl+1 / 2 / 3). Each one has a terminal tab and a web tab, and nothing closes when you switch.

| Codex CLI and ChatGPT | Gemini CLI and Gemini |
|---|---|
| ![Codex screen](docs/images/codex.jpg) | ![Gemini screen](docs/images/gemini.jpg) |

## Features

- **Projects:** browse your projects folder, create a new project, or reopen a recent one with one click.
- **Tabs:** run several Claude Code sessions side by side.
- **Clickable paths:** click a path in the terminal to open the folder, image or PDF. Other files are only shown in their folder, never run.
- **Files and images:** drag and drop files, or paste an image from the clipboard.
- **Model picker:** the list comes from your installed Claude Code, so new models appear when you update it.
- **Usage at a glance:** today's tokens, the session limit and the weekly limit.
- **Subscription renewal:** The panel cannot read your renewal date, so you need to set it yourself: click the renewal card at the bottom left and choose the date from the menu. After that it counts down and repeats every month. If you cancelled your subscription, mark it in the same menu.
- **Multiple accounts:** add your own Claude accounts and switch without signing out.
- **Notifications:** know when Claude finishes, needs approval, or has produced a new build.
- **Looks:** dark and light themes; English, Turkish and German.

### All commands, searchable

`/` commands are grouped and explained. Click one to send it to the terminal.

<img src="docs/images/commands.jpg" alt="Command list" width="420">

### Find your builds

APK, EXE, installer and PDF files from your projects are collected in one place.

![Builds view, light theme](docs/images/builds-light.jpg)

## Install

Download the latest version from [Releases](../../releases).

**You need:** [Claude Code](https://code.claude.com/docs), [Node.js](https://nodejs.org) and [Git](https://git-scm.com), plus your own account for each service. If one of these tools is missing, the panel offers to install it. Codex CLI and Gemini CLI are optional.

### Windows

Run `AIPanel-Setup-x.y.z.exe`. The app is not code-signed yet, so Windows may show "Windows protected your PC". Click **More info**, then **Run anyway**.

If you have a second internal drive, the installer places the app there. On first start it then moves your Claude Code, Codex and Gemini data (settings, history and sign-ins) from drive C next to the app, so it survives a Windows reinstall. **Back up your `.claude` folder first.**

When you uninstall, you are asked whether to delete your data. The default is **No**. If the app is on a second drive, choosing **Yes** also permanently deletes your Claude Code, Codex and Gemini history and sign-ins.

### macOS (12 or later)

Open the `.dmg` and drag AI Panel to Applications. If macOS blocks it, go to **System Settings → Privacy & Security** and click **Open Anyway**. Tested on Intel; not yet tested on Apple silicon.

### Check your download

Each release includes a `.sha256` file. In PowerShell:

```powershell
Get-FileHash .\AIPanel-Setup-x.y.z.exe -Algorithm SHA256
```

## Privacy and security

- The panel has no server, no analytics and no ads. The developer receives no data.
- Settings and sign-ins stay on your computer. Details: [Privacy and disclaimer](PRIVACY.md).
- If you sign in on the Claude Web tab, the panel uses that session to read your usage limits and the open chat's length from claude.ai. This is not an official API and may stop working.
- What you send to Claude, ChatGPT or Gemini is covered by those companies' terms.
- Camera and microphone access are always denied.
- Programs in a project folder cannot replace the real `claude`, `codex` or `gemini`. To run a script in the panel's terminal on Windows, type `.\script.bat`.
- There is no automatic update. Check Releases for new versions.

Found a security problem? Please report it privately from the **Security** tab. See [SECURITY.md](SECURITY.md).

## Build from source

```
npm install
npm start
npm run dist       # Windows installer
npm run dist:mac   # macOS .dmg (on a Mac)
```

The interface uses plain JavaScript with Electron, xterm.js and node-pty. Code comments are in Turkish.

## License

[MIT with the Commons Clause](LICENSE). You may use, change and share AI Panel for free, but you may not sell it or a product or service based mainly on it. Keep the license text when you share it.

Claude, ChatGPT, Codex, Gemini and other names belong to their owners and are used only to describe compatibility.
