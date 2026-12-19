# MuseCanvas FRAME v1.0

[简体中文](README.md) · **English** · [Download for Windows x64](https://github.com/ZzZaadx/MuseCanvas-FRAME/releases/download/v1.0/MuseCanvas-FRAME-v1.0-win-x64.zip) · [Get support](#get-support)

**Plan a shot on the left, generate it in Muse on the right, then bring the result back to its place on the canvas.** MuseCanvas FRAME is a Windows desktop workspace for image and video creators. It keeps references, prompts and collected results connected so you can return to a shot and see how you made it.

Imagine trying two camera moves on the same coastal scene. Connect the photograph to two prompt nodes. Write a slow push-in for one and a sideways tracking shot for the other. Keep each result on its own branch. Tomorrow you can revise the tracking shot without searching a chat history for the original photo and prompt.

![The Misty Coast sample with a connected reference and prompt. Muse Web opens from the upper right.](docs/screenshots/canvas-en.png)

## What you can make

| Creative task | How to approach it | What you keep |
| --- | --- | --- |
| Compare takes | Connect one reference to multiple prompts and vary framing, timing or movement | Each draft, its links and the collected result |
| Keep a character consistent | Connect a portrait and a motion clip, then use `@` to assign each a role | A record of which reference controls appearance and which guides movement |
| Turn a brief into a prompt | Pick a FRAME skill, describe the details to preserve and review the draft | Editable text and the settings you applied |
| Study a shot | Find cuts locally, inspect frames and choose segments for model analysis | Frame notes, A/B drafts and first-frame descriptions |
| Reuse earlier work | Drag a file from Assets into another canvas and connect it to a new node | A local media library shared across projects |

## Working with Muse

### 1. Sign in beside your canvas

Click **Muse Web** in the upper right. The right pane opens [muse.ai](https://muse.ai/). Sign in on the website and open a conversation with a prompt field. Drag the divider to give more room to the canvas or the conversation.

**If you already have a prompt, you can use Muse without configuring a separate model API key.** FRAME can optionally use your own model to draft prompts. Media generation in Muse uses the account signed in on the right, subject to its available features and credits. The app includes no account, model subscription or credits.

### 2. Connect the files you intend to send

Drop images, video or audio onto the canvas. Drag a connection from the dot on a media node to a prompt or generation node. Type `@` and choose the thumbnail you want. Reference IDs keep their original spelling across languages. For example:

> Keep the character, red coat and coastal framing from @图片1. Match the camera speed in @视频1. Move in from behind and let the lighthouse appear through the fog at five seconds. Keep the sound of the waves.

![The reference picker shows the identifier, thumbnail and name of a connected file](docs/screenshots/references.png)

**Connections determine the attachments. Mentions explain their roles.** MuseCanvas collects and deduplicates connected files and adds a reference key to the prompt. A file can be uploaded even if you never mention it in the text. Disconnect anything you want to keep out of the request. The limit is eight files totaling 16 MB per submission.

### 3. Decide when to send

| Action | Where the content goes | Does it start a Muse generation? |
| --- | --- | --- |
| **Apply prompt** in FRAME | Updates the local canvas | No |
| **Fill in Muse** with Auto-submit off | Places text in the web editor. The site may upload attachments immediately. | You confirm on the website |
| **Submit** with Auto-submit on | Passes text and attachments to the active Muse conversation | Attempts one click on Send after checks. Credits may be used. |

**Auto-submit is on by default on first use.** To review a draft, check the connections first and turn off Auto-submit at the bottom of the web pane. Before attempting to send, the app checks for existing drafts, attachments, matching pending requests and an available send button. If submission status is unclear, inspect the conversation before trying again.

### 4. Collect the result and keep working

After detecting a send, the app reserves a place for the result. It uses a task ID, the prompt, the media already present before submission and the expected file type to identify new output. When it finds a match, it tries to save the file locally and attach it to the corresponding node. Preview it, save a copy or connect it to another prompt.

If nothing comes back, return to the original account and conversation, scroll to the generated media and click **Collect result**. If needed, open the web preview and save the file manually. Switching accounts or quitting interrupts automatic tracking. Website changes can also affect detection. Check for an existing result before paying for another generation.

## How WebView2 connects the two sides

A C# WinForms desktop host runs two Microsoft Edge WebView2 views. The host passes task information between them.

| Component | Responsibility |
| --- | --- |
| Local canvas | Loads HTML, CSS and JavaScript shipped with the app. You can arrange nodes, links and drafts without running a web server. |
| Desktop host | Reads selected local files, checks attachment sizes, tracks task ownership and saves collected files. |
| Muse Web | Displays the live website for sign-in, attachments, submission and generation. Muse controls verification, account permissions and credits. |

On supported Muse pages, the app runs a [bridge script](src/muse.js) that reads the state of the editor, attachments and result cards. It can fill the editor, click Send or collect media in response to your actions. You can see the conversation and review what the site received. Changes to the website may require updates to this script. This is an independent community project, unaffiliated with Muse.

## Account security and data boundaries

- **Sign-in.** Authenticate on Muse or its sign-in provider’s page. The desktop settings do not ask for your Muse password or cookies. The app does not import your regular browser session. Password autosave and general autofill are disabled in the main Muse view. Website sessions can still persist on disk.
- **Multiple accounts.** Each account has a separate WebView2 browsing-data directory. Switching closes the previous view and clears active tracking requests. **Canvases, assets and model settings are shared under the same Windows user.** Use separate Windows accounts if people sharing a computer also need separate project files.
- **Access to desktop functions.** Canvas commands are accepted only from the local entry page. The Muse bridge checks both the active page and message origin against HTTPS on `muse.ai` and `www.muse.ai`. Web messaging to the host is disabled in sign-in popups. See [window and account handling](src/Window.cs), [navigation and script loading](src/MuseNetwork.cs) and [result matching](src/Media.cs).
- **Model credentials.** The optional API key is encrypted with Windows DPAPI for the current Windows user and stored in `writer.json`. It is decrypted for requests to the endpoint you configure. Check the provider domain. Remote endpoints require HTTPS, while loopback endpoints may use HTTP. This protection does not encrypt project files or protect against malicious software running as the same user. [Implementation](src/Services.cs)
- **Sign-out and backups.** Choose **Clear session** in the Muse account menu to clear the active embedded browser’s data. Hiding the pane leaves the session intact. To back up your work, close the application and copy `projects.json` and `media` from `%LOCALAPPDATA%\MuseCanvas\Studio`. Keep `Profiles`, `Workspace` and `writer.json` out of shared archives.

## FRAME: choose one of 19 visual skills

Search for **Cinematic Stills & Storyboards**. Choose a triptych, a 21:9 ratio and English output. You can write the brief in Chinese and edit the English draft before applying it. Applying updates the selected prompt or creates a new node if no prompt is selected. You can undo the change.

![FRAME controls for format, aspect ratio, output language and references](docs/screenshots/skills-en.png)

| Category | Available skills |
| --- | --- |
| Characters and portraits | Fantasy character design, casting sheets, candid portraits, atmospheric portraits |
| Photography and film | Photography direction, world photography, window views, cinematic stills and storyboards |
| Illustration | Hand-drawn photo studies, street illustration |
| Posters | Film, Chinese aesthetics, cultural editorial, regional typography, minimalist magazine, collage |
| Social, branding and decks | Social graphics, logo and identity, concept proposals |

Configure an OpenAI-compatible Chat Completions endpoint, model ID and key in Settings. **FRAME sends the brief and only the images you check to the selected provider.** This differs from the connected-file behavior in Muse. WebP files are sent at original size up to 1 MB. Other images are reduced to a maximum of 640 pixels on the long edge. Images require a vision model. Provider fees may apply. Skills produce editable instructions, including slide-by-slide briefs for presentations.

## Video analysis: study motion one segment at a time

Press `R` to select an MP4, MOV, M4V or WebM file. The app measures duration, cuts and beats locally. Step through frames, record notes and decide which segments to send for model analysis.

![Video import and local analysis steps, with a choice of analysis provider](docs/screenshots/reverse.png)

Preview instructions and samples before using Muse Web or your own vision API. Each segment can include eight sampled images, or seven plus one portrait for character replacement. This step sends images and text without the original audio track. The two routes use separate billing and never switch automatically. Keep A/B drafts and an English first-frame description, then compare the resulting clip with the source.

## Install and build

1. Use Windows x64 with .NET Framework 4.8 and Microsoft Edge WebView2 Runtime. Close older versions and back up your projects before upgrading.
2. [Download the ZIP](https://github.com/ZzZaadx/MuseCanvas-FRAME/releases/download/v1.0/MuseCanvas-FRAME-v1.0-win-x64.zip), extract the entire folder and run `MuseCanvas-FRAME-v1.0.exe`. The upper-right controls switch languages and open GitHub. Some advanced templates and external pages retain their original language.
3. Video analysis additionally requires Node.js 20+, FFmpeg and FFprobe.

To build from source, run `build.cmd` on Windows. Run `node --test tests/logic.test.mjs` with Node.js 20+. You can edit the [skill catalog](ui/frame/public/skill-catalog.js), [English labels](ui/frame/public/english.js) and [community prompt rules](ui/frame/prompt-engine.js). Fork the project and submit a pull request with your changes and verification steps. [MIT license](LICENSE) · [Third-party notices](licenses/)

## Get support

For installation, sign-in, attachment, result collection or other issues, email **[c2822658454@gmail.com](mailto:c2822658454@gmail.com)** or [open a GitHub issue](https://github.com/ZzZaadx/MuseCanvas-FRAME/issues).

Include your Windows and app versions, steps to reproduce, expected behavior and the actual message. Use email for sensitive account or security concerns. Redact screenshots and never send passwords, verification codes, cookies or API keys.
