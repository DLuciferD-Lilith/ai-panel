# AI Panel: Privacy and Disclaimer

Last updated: 2026-12-29 (version 1.2.4)

## In short

- AI Panel has no server of its own. The developer receives no data from you: there are no analytics, ads, tracking or automatic crash reports.
- The data the panel keeps stays on your computer.
- The panel is an interface that opens Claude, ChatGPT and Gemini. What you type into those services goes directly to the company concerned and is subject to its terms.

## Stored on your computer

- Panel settings, recently opened projects and the list of accounts you added.
- Usage limit information, and which chat was opened with which account.
- An error log (`hata.log`). It may contain file paths, command output and your Windows user name. It is never sent anywhere automatically; check its contents before you share it.
- Cookies for your Claude Web, ChatGPT and Gemini logins.
- The data of the Claude Code, Codex and Gemini tools themselves: login details, settings, memory and conversation history. The tools write this data. The panel reads and edits part of it to show your account, keep accounts separate and count tokens.
- Images you paste into a message (as temporary files) and images you download from the web.

**Location**

- Windows, installed on a drive other than C: `AI Panel Verileri\<user name>`, next to the install folder.
- Windows, installed on the C: drive: `%APPDATA%\Claude Panel`. The tools' data stays in their own folders (`.claude`, `.codex`, `.gemini`).
- macOS: `~/Library/Application Support/Claude Panel`.
- Downloaded images are kept in the image folder chosen in Settings.

**Moving data:** If the panel is installed on a drive other than C:, it moves the `.claude`, `.codex` and `.gemini` folders into `AI Panel Verileri` on first start. A link remains in the old location, so these tools use the same data in terminals outside the panel.

## Internet connections

Connections made by the panel itself:

- **claude.ai usage information:** If you are logged in to Claude Web inside the panel, the panel uses your session to request your usage limits while it is open. This request is sent automatically (at most once a minute, plus after each reply). While a Claude Web chat is open, that chat is also read from claude.ai to estimate its token count. The results stay on your computer. If you do not want this, log out with Settings > Clear web sessions > Claude.
- **Installing missing tools:** Only if you press "Install", Node.js, Git, Claude Code, Codex or Gemini is downloaded from its official source or a package registry (winget, npm).

Connections made by the services you open:

- The Claude Code, Codex and Gemini terminals and the Claude, ChatGPT and Gemini web pages connect to their own servers. These tools may collect their own statistics. See the privacy policies of Anthropic, OpenAI and Google.

## Deleting your data

- **Web logins:** Settings > Clear web sessions.
- **Panel data:** On Windows, the uninstaller asks whether to delete your data. "No" keeps it. "Yes" deletes it permanently. If the panel is installed on a drive other than C:, this includes the memory and conversation history of Claude Code, Codex and Gemini.
- **On macOS**, delete the folder listed above manually.
- **For data on the services' servers**, use the account settings of the company concerned.

## Disclaimer

- AI Panel is free and provided **as is**, without warranty of any kind. To the extent permitted by law, the developer is not liable for damages arising from its use. The binding text is in the `LICENSE` file.
- AI tools can change and delete files and run commands on your computer. Read what they are about to do before you approve it, and back up important files.
- AI answers can be wrong.
- You are responsible for complying with the terms of the services you use and for paying their fees.

## Independence

AI Panel is an independent project. It is not affiliated with, sponsored by or endorsed by Anthropic, OpenAI or Google. Claude, ChatGPT, Codex and Gemini are trademarks of their respective owners and are used only to describe compatibility.

## Changes and contact

If this text changes, the new version is published with the program and in the GitHub repository. For questions, open an issue in the GitHub repository. Do not post passwords, keys or conversation content there; issues are public.
