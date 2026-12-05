# claude-thumbnails

**See the images you attach to a Claude Code prompt, before and after you send it.**

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![Claude Code mod](https://img.shields.io/badge/Claude%20Code-mod-d97757.svg)
![macOS](https://img.shields.io/badge/platform-macOS-black.svg)
![Model calls: none](https://img.shields.io/badge/model%20calls-none-2ea44f.svg)

Claude Code shows an attached picture as `[Image #1]`. With three of them in the prompt you no longer know which is which. This mod draws a small framed card for each one, all the same size, with an `Open N` button under it.

![Three preview cards above the Claude Code prompt](assets/before-sending.png)

## Install

In Claude Code:

```
/plugin install thumbnails --marketplace GonzaloMB/claude-thumbnails
```

or from a terminal:

```sh
claude plugin install thumbnails --marketplace GonzaloMB/claude-thumbnails
```

Open a new session to load it. Then paste or drop an image into the prompt.

## What you get

- **Before you send:** a card for each `[Image #N]` in the prompt, as soon as you paste or drop the image. Removing the marker takes its card away.
- **After you send:** the same cards in one row under your message. A prompt typed while Claude is still working gets none.
- **`Open N`** opens the original in the macOS viewer. The card is a centered crop, only to tell pictures apart. A picture cannot be clicked itself: Claude Code gives mods no click on images.

![The same cards under the sent message](assets/after-sending.png)

## Long prompts keep their previews

Claude Code caps the prompt box at about half the terminal and takes those rows from the band above it. Instead of being cut off, the cards shrink to the rows left:

| Rows free above the prompt | What is drawn |
| --- | --- |
| 6 or more | Framed cards with `Open N` under each |
| 3 to 5 | Smaller pictures with `Open N` under each |
| 1 or 2 | One row: a tiny picture beside each `Open N` |

![A long prompt with the previews in a single row](assets/long-prompt.png)

## Requirements and limits

- macOS and the terminal only. The cards are cut with `sips`, which comes with macOS, and kept in the session's scratchpad.
- The terminal must draw images (kitty, Ghostty, iTerm2 3.5 and later, Herdr). Elsewhere the frame and button show without the picture.
- Only PNG files are previewed, up to 6 per prompt.
- The picture is read from the folder where Claude Code keeps the session's pasted images. That place is not a documented interface: if an update moves it, the cards stop showing and nothing else breaks.
- The cards of the last 12 sent prompts are kept in session state.
- Tried with Claude Code 2.1.332.

## Privacy and cost

It only reads what you attached and draws on screen. It never calls the model, adds nothing to your prompt and registers no tools, so it spends no credits. Nothing leaves your machine.

## More mods for Claude Code

| Project | What it does |
| --- | --- |
| [claude-multi](https://github.com/GonzaloMB/claude-multi) | Run several Claude Code accounts as one: at a usage limit, the same conversation carries on in the next. |
| [claude-progress](https://github.com/GonzaloMB/claude-progress) | A progress bar above the prompt while Claude works. |
| **claude-thumbnails** | Previews of the images you attach. |
| [claude-paste](https://github.com/GonzaloMB/claude-paste) | Edit a pasted block in a roomy panel before you send it. |
| [gonnawork](https://github.com/GonzaloMB/gonnawork) | A macOS workspace for coding with agents, with an installer for these mods. |

Each one installs on its own.

## Develop

```sh
claude plugin validate .
claude plugin test .
```

`tsconfig.json` extends the type files Claude Code writes into `.claude-plugin/types/` when it loads the mod, so a fresh clone can run `tsc` only after Claude Code has loaded it once.

## License

[MIT](LICENSE). Independent project, not affiliated with or endorsed by Anthropic.
