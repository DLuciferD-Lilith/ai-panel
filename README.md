# AI Panel

**A desktop app that brings Claude Code, Codex and Gemini together in one window.**

English · [Türkçe](README.tr.md)

AI Panel lets you use AI coding tools without memorizing commands. Pick a project and press start, and the tool you chose opens in a real terminal, right in that project's folder. The app is completely free, and its source code is public. You can download the Windows version now; the macOS version will be added later. Selling it is not allowed.

> AI Panel is an independent project. It is not affiliated with, endorsed by or sponsored by Anthropic, OpenAI or Google.
>
> **Note:** The ChatGPT (Codex) and Gemini sections have not been tested yet, so they may not work as expected.

![AI Panel home screen](docs/images/home-dark.jpg)

## Three assistants, one window

You can switch between Claude, ChatGPT and Gemini by clicking the rings at the top left, or with Ctrl+1, Ctrl+2 and Ctrl+3. Each assistant has its own terminal tab and web tab. Nothing closes when you switch, so your work is still there when you come back.

| Codex CLI and ChatGPT | Gemini CLI and Gemini |
|---|---|
| ![Codex screen](docs/images/codex.jpg) | ![Gemini screen](docs/images/gemini.jpg) |

## What you can do

- **Manage your projects.** Browse your projects folder, create a new project, or reopen a recent one with a single click.
- **Run several sessions at once.** Your Claude Code sessions run side by side in separate tabs.
- **Click file paths in the terminal.** Folders, images and PDFs open directly. For safety, other files are never run; the panel only shows them in their folder.
- **Add files and images.** Drag files into the window, or paste an image you have copied.
- **Choose a model from a list.** The list comes from the Claude Code installed on your computer, so new models appear when you update it.
- **Keep an eye on your usage.** See the tokens you have used today, your session limit and your weekly limit.
- **See how many days are left until your subscription renews.** The panel cannot look up this date, so you need to enter it once. Click the subscription card at the bottom left and choose the date. The panel then counts down the days and starts again every month. If you have cancelled your subscription, you can mark that in the same menu.
- **Use more than one Claude account.** Once you have added your own accounts, you can switch between them without signing out.
- **Get notifications.** The panel tells you when Claude finishes, needs your approval, or has produced a new build.
- **Change the look.** Choose a dark or light theme, and use the app in English, Turkish or German.

### No commands to memorize

All `/` commands are listed in groups, each with a short explanation of what it does. Click a command to send it to the terminal.

<img src="docs/images/commands.jpg" alt="Command list" width="420">

### All your builds in one place

The APK, EXE, installer and PDF files from your projects are collected on one screen, so you don't have to search through folders to find them.

![Builds view, light theme](docs/images/builds-light.jpg)

## Install

You can download the latest version from the [Releases](../../releases) page.

The panel needs [Claude Code](https://code.claude.com/docs), [Node.js](https://nodejs.org) and [Git](https://git-scm.com) on your computer. If one of them is missing, the panel notices and offers to install it. Codex CLI and Gemini CLI are optional. You need your own account for each service you want to use.

### Windows

Run the `AIPanel-Setup-x.y.z.exe` file you downloaded. The app is not code-signed yet, so Windows may show the message "Windows protected your PC". If it does, click **More info** and then **Run anyway**.

If your computer has a second internal drive, the app is installed there. The first time it starts, the panel moves your Claude Code, Codex and Gemini settings, history and sign-ins from drive C to a folder next to the app, so you don't lose them if you reinstall Windows. **We recommend backing up your `.claude` folder before you install.**

When you uninstall the app, you are asked whether to delete your data as well, and the default answer is **No**. If the app is installed on a second drive, choosing **Yes** also permanently deletes your Claude Code, Codex and Gemini history and sign-ins.

### macOS (12 or later)

> The macOS version has not been released yet. When it is ready, the `.dmg` file will be added to the Releases page. If you don't want to wait, you can [build the app from source](#build-from-source) on your own Mac.

Once it is available, open the `.dmg` file and drag AI Panel to the Applications folder. If macOS blocks the app, go to **System Settings → Privacy & Security** and click **Open Anyway**. The app has been tested on Intel Macs, but not yet on Macs with Apple silicon.

### Check your download (optional)

You can install the app without this step. Every release comes with a `.sha256` file. To make sure your download is complete and has not been changed, run the command below in PowerShell and compare the result with the value in that file.

```powershell
Get-FileHash .\AIPanel-Setup-x.y.z.exe -Algorithm SHA256
```

## Privacy and security

- The panel has no server of its own. It shows no ads, does not track how you use it, and sends no data to the developer.
- Your settings and sign-ins are stored on your own computer. You can read the details on the [Privacy and Disclaimer](PRIVACY.md) page.
- If you sign in on the Claude Web tab, the panel uses that session to read your usage limits and the length of the open chat from claude.ai. This is not an official method, so it may stop working in the future.
- Anything you write to Claude, ChatGPT or Gemini is covered by the terms of the company that runs it.
- The panel always denies requests from web pages to use your camera or microphone.
- A program in a project folder cannot take the place of the real `claude`, `codex` or `gemini` command. To run your own script in the panel's terminal on Windows, type its name as `.\script.bat`.
- The panel does not update itself. Check the Releases page for new versions.

If you find a security problem, please report it privately from the **Security** tab instead of posting it publicly. [SECURITY.md](SECURITY.md) explains how.

## Build from source

```
npm install
npm start
npm run dist       # builds the Windows installer
npm run dist:mac   # builds the macOS .dmg (must be run on a Mac)
```

The interface is written in plain JavaScript. The app uses Electron, xterm.js and node-pty. Comments in the code are in Turkish.

## License

**AI Panel is free, and selling it is not allowed.** You may use it, change it and share it with others free of charge. You may not charge money for AI Panel, or for a product or service that gets most of its value from it. When you share it, include the license text. The binding text is in the [LICENSE](LICENSE) file (MIT License with the Commons Clause).

Claude, ChatGPT, Codex, Gemini and other product names belong to their owners. They are used here only to explain which tools the app works with.
