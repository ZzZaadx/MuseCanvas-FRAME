# MuseCanvas FRAME v1.0

[简体中文](README.md) · **English** · [Download for Windows x64](https://github.com/ZzZaadx/MuseCanvas-FRAME/releases/download/v1.0/MuseCanvas-FRAME-v1.0-win-x64.zip) · [Report an issue](https://github.com/ZzZaadx/MuseCanvas-FRAME/issues)

Connect images, clips and audio to editable prompts on an infinite canvas. Explore 19 visual skills, keep several drafts side by side and send a selected version to Muse.

![English workspace with a reference connected to the original Chinese sample prompt](docs/screenshots/canvas-en.png)

## Get started

1. Install .NET Framework 4.8 and Microsoft Edge WebView2 Runtime on Windows x64. Close older versions and back up `%LOCALAPPDATA%\MuseCanvas\Studio` before upgrading.
2. Extract the entire ZIP and run **MuseCanvas-FRAME-v1.0.exe**. Click **EN** in the upper right to switch to English. Click **中文** to switch back. This choice is saved locally. The GitHub button opens this repository in your default browser.
3. Try the built-in coastal scene, or double-click the canvas to create a prompt. Drag from a media node to a prompt and type **@** to reference attached files. Existing drafts, filenames and reference IDs keep their original language.
4. Open Settings and enter an OpenAI-compatible Chat Completions endpoint, model ID and key. FRAME sends the brief and only the images you check to your provider. Choose a vision model for images. Provider fees may apply.
5. Search the left sidebar for **Cinematic Stills & Storyboards**. Choose a triptych and a 21:9 ratio. Output language is independent of the interface. Review the prompt before applying. With no prompt selected, applying creates a new node.

![FRAME format, ratio and output language controls](docs/screenshots/skills-en.png)

## Creative tools

- **Character and portrait work** — fantasy character design, casting sheets, candid and atmospheric portraits.
- **Photography and film** — camera direction, locations, window views, stills, storyboards and video prompts.
- **Design** — photo illustration, poster and editorial styles, brand identity and presentation briefs.
- **Video analysis** — install Node.js 20+, FFmpeg and FFprobe, then press R. Inspect local cuts and sampled frames before requesting a breakdown via Muse or your own API.

Applying a prompt only changes the canvas. Filling a Muse draft uploads connected media, up to eight files totaling 16 MB. Turn off **Auto-submit** to review before sending. Muse and external providers manage their own accounts and billing. Some advanced analysis templates, system messages and the embedded website may use their original language.

## Build and contribute

Run `build.cmd` on Windows and `node --test tests/logic.test.mjs` with Node.js 20+. Fork the repository, create a branch and submit a pull request describing the change and verification. Keep keys, profiles and personal files out of commits.

[Skill catalog](ui/frame/public/skill-catalog.js) · [English skill labels](ui/frame/public/english.js) · [Community prompt rules](ui/frame/prompt-engine.js) · [MIT license](LICENSE) · [Third-party notices](licenses/)

Independent community project, unaffiliated with Muse.
