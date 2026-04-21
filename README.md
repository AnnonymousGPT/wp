# Local AI WhatsApp Web Assistant

Local Node.js assistant for WhatsApp Web that watches incoming messages, asks Ollama for short Hinglish responses, and either suggests or auto-sends replies with conservative safeguards.

## Features

- Puppeteer automation for WhatsApp Web
- Persistent login session with manual QR scan
- JSON-backed chat memory and append-only event logs
- Ollama integration using `phi3:latest`
- Confidence scoring and guarded auto-send
- Injected WhatsApp-side overlay with `Send`, `Edit`, and `Ignore`
- Human-like delays, filler variation, and duplicate protection

## Folder Structure

```text
.
|-- data/
|   `-- .gitkeep
|-- src/
|   |-- ai/
|   |-- automation/
|   |-- server/
|   |-- shared/
|   |-- storage/
|   |-- ui/
|   `-- index.js
|-- .env.example
|-- .gitignore
|-- package.json
`-- README.md
```

## Setup

1. Install [Node.js 18+](https://nodejs.org/).
2. Install [Ollama](https://ollama.com/) and confirm your local model exists:
   - `phi3:latest`
3. Copy `.env.example` to `.env` and adjust values if needed.
4. Install dependencies:

```bash
npm install
```

## Run

```bash
npm run start
```

## Package

```bash
npm run package:release
```

This creates a clean handoff zip at `dist/local-whatsapp-ai-assistant.zip` without runtime data, session files, or `node_modules`.

Then:

1. WhatsApp Web opens in Chromium.
2. Scan the QR code manually on first run.
3. Open the overlay on the right side of WhatsApp Web.
4. Incoming messages will be suggested automatically, or auto-sent if `Auto Mode` is enabled and the confidence checks pass.

## Environment Config

- `OLLAMA_BASE_URL`: local Ollama endpoint
- `OLLAMA_MODEL`: default `phi3:latest`
- `DEFAULT_MODE`: `suggest` or `auto`
- `AUTO_SEND_THRESHOLD`: minimum confidence required for auto-send
- `MIN_TYPING_DELAY_MS` / `MAX_TYPING_DELAY_MS`: typing delay range
- `CHAT_CONTEXT_LIMIT`: how many prior messages are sent to Ollama
- `GLOBAL_MIN_INTERVAL_MS`: minimum delay between any sends
- `PER_CHAT_COOLDOWN_MS`: cooldown per chat before another auto-send
- `MAX_AUTO_SENDS_PER_HOUR`: throttle to avoid spammy behavior
- `WA_PROFILE_DIR`: local Chromium profile directory for session persistence

## Sample Test Scenario

1. Start the app and log into WhatsApp Web.
2. Send yourself or a test account a message like `kal milna hai kya?`.
3. Confirm the overlay shows:
   - the incoming message
   - a generated Hinglish reply
   - confidence score
4. In Suggest Mode, click `Send` and verify the message appears in the chat.
5. Switch to Auto Mode, send a simple greeting, and verify the reply sends only after a random delay.

## Common Errors + Fixes

- `Failed to call Ollama`
  - Ensure `ollama serve` is running and `OLLAMA_BASE_URL` is reachable.
- `Model not found`
  - Run `ollama list` and update `OLLAMA_MODEL` if needed.
- `WhatsApp session expired`
  - Delete the `.wa-profile` folder and scan the QR again.
- `Message not detected`
  - WhatsApp Web DOM may have changed; update selectors in `src/automation/dom.js`.
- `Auto-send blocked`
  - Check confidence threshold, cooldown settings, or duplicate protection logs in `data/events.jsonl`.

## Notes

- v1 is intentionally scoped to text messages only.
- The UI is an injected in-page overlay, not a Chrome extension.
- All replies go through local Ollama; no paid APIs are required.
