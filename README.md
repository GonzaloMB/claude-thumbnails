# claude-thumbnails

**Thumbnails for the images you attach to a prompt.**

After you send a prompt with attached images, a thumbnail of each one appears in the conversation, with its name, type, dimensions and size.

## What you get

- One row per image, right after your prompt: the thumbnail, then `name · type · 640×480 · 81 KB`. Up to 4 images per prompt.
- Thumbnails need a terminal that draws images: kitty, Ghostty, or iTerm2 3.5 and later. Anywhere else you get the caption.
- PNG images up to 2 MiB get a thumbnail. Other formats, or bigger PNGs, get the caption only: a mod receives the image bytes but cannot decode a JPEG.
- The pixels of the last 4 images are kept in session state, and the captions of the last 100. A picture that is let go falls back to its caption; its small state key stays until the session ends.

## Limits

- Terminal only. The desktop app, VS Code and mobile already show attachments in their own rows.
- After sending, not while typing: Claude Code gives a mod the bytes of an attached image only while the prompt is being submitted.
- A prompt you type while Claude is still working gets no thumbnail.

## Install

In Claude Code:

```
/plugin install thumbnails --marketplace GonzaloMB/claude-thumbnails
```

or from a terminal:

```sh
claude plugin install thumbnails --marketplace GonzaloMB/claude-thumbnails
```

Open a new session to load it.

## It costs nothing to run

It only reads what you attached and draws on screen. It never calls the model, adds nothing to your prompt and registers no tools, so it spends no credits.

## Develop

```sh
claude plugin validate .
claude plugin test .
```

`tsconfig.json` extends the type files Claude Code writes into `.claude-plugin/types/` when it loads the mod, so a fresh clone can run `tsc` only after Claude Code has loaded it once.

## Part of a family

Built beside [claude-multi](https://github.com/GonzaloMB/claude-multi), which runs several Claude Code accounts as one. This mod does not need it.

## License

MIT
