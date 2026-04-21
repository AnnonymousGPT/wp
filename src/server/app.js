const express = require("express");

function createApp({ config, storage, assistant, logger }) {
  const app = express();

  app.use((req, res, next) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    if (req.method === "OPTIONS") {
      return res.sendStatus(204);
    }
    next();
  });

  app.use(express.json());

  app.get("/", async (req, res, next) => {
    try {
      const status = await assistant.getStatus();
      const pending = await storage.listPendingReplies();

      res.type("html").send(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>WhatsApp AI Assistant</title>
    <style>
      :root {
        color-scheme: dark;
        --bg: #081019;
        --panel: #101c29;
        --muted: #8fa3b8;
        --text: #eef4fb;
        --accent: #25d366;
        --line: rgba(255,255,255,0.08);
      }
      body {
        margin: 0;
        font-family: "Segoe UI", sans-serif;
        background: radial-gradient(circle at top, #163047, var(--bg) 50%);
        color: var(--text);
      }
      .wrap {
        max-width: 920px;
        margin: 0 auto;
        padding: 32px 20px 56px;
      }
      .hero, .card {
        background: rgba(16, 28, 41, 0.94);
        border: 1px solid var(--line);
        border-radius: 20px;
        padding: 22px;
        box-shadow: 0 18px 48px rgba(0,0,0,0.28);
      }
      .hero { margin-bottom: 18px; }
      .grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
        gap: 18px;
      }
      .badge {
        display: inline-block;
        padding: 6px 10px;
        border-radius: 999px;
        background: rgba(37, 211, 102, 0.12);
        color: #7ff0a6;
        font-size: 13px;
        margin-bottom: 10px;
      }
      h1, h2, p { margin-top: 0; }
      p, li, code { color: var(--muted); }
      a { color: #9fe9b9; }
      .pending {
        margin-top: 18px;
        background: rgba(255,255,255,0.03);
        border: 1px solid var(--line);
        border-radius: 14px;
        padding: 14px;
      }
      .row {
        display: flex;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
      }
      pre {
        white-space: pre-wrap;
        background: rgba(255,255,255,0.03);
        padding: 12px;
        border-radius: 12px;
        border: 1px solid var(--line);
        color: var(--text);
      }
    </style>
  </head>
  <body>
    <div class="wrap">
      <section class="hero">
        <div class="badge">${status.whatsapp.ready ? "WhatsApp connected" : "Waiting for WhatsApp"}</div>
        <h1>WhatsApp AI Assistant</h1>
        <p>This local server powers the WhatsApp overlay and APIs. Keep the WhatsApp Web Puppeteer tab open for live message detection.</p>
        <div class="row">
          <div><strong>Mode:</strong> <code>${status.settings.mode}</code></div>
          <div><strong>Model:</strong> <code>${config.ollamaModel}</code></div>
          <div><strong>Pending replies:</strong> <code>${pending.length}</code></div>
        </div>
      </section>
      <section class="grid">
        <article class="card">
          <h2>API Endpoints</h2>
          <p><a href="/health">/health</a></p>
          <p><a href="/api/status">/api/status</a></p>
          <p><a href="/api/pending">/api/pending</a></p>
          <p><a href="/api/debug/dom">/api/debug/dom</a></p>
        </article>
        <article class="card">
          <h2>How It Works</h2>
          <p>1. WhatsApp Web stays open in Puppeteer.</p>
          <p>2. New incoming messages are watched from the DOM.</p>
          <p>3. Replies are generated or templated, then shown in the overlay.</p>
        </article>
      </section>
      <section class="card" style="margin-top:18px;">
        <h2>Latest Pending</h2>
        ${
          pending.length
            ? pending
                .slice(0, 3)
                .map(
                  (item) => `<div class="pending">
                    <div class="row"><strong>${item.sender}</strong><span>${Math.round(item.confidence * 100)}%</span></div>
                    <p><strong>Incoming:</strong></p>
                    <pre>${item.incomingText}</pre>
                    <p><strong>Suggested:</strong></p>
                    <pre>${item.suggestedReply}</pre>
                    <p><strong>Options:</strong></p>
                    <pre>${(item.suggestions || []).map((option) => `- ${option.text}`).join("\n")}</pre>
                  </div>`
                )
                .join("")
            : "<p>No pending replies yet. Send a fresh WhatsApp message to trigger the assistant.</p>"
        }
      </section>
      <section class="card" style="margin-top:18px;">
        <h2>Watcher Debug</h2>
        <pre>${JSON.stringify(status.debug?.lastDomDebug || { note: "No DOM snapshot yet" }, null, 2)}</pre>
      </section>
    </div>
  </body>
</html>`);
    } catch (error) {
      next(error);
    }
  });

  app.get("/health", (req, res) => {
    res.json({ ok: true });
  });

  app.get("/api/status", async (req, res, next) => {
    try {
      const status = await assistant.getStatus();
      res.json(status);
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/pending", async (req, res, next) => {
    try {
      const items = await storage.listPendingReplies();
      res.json({ items });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/debug/dom", async (req, res, next) => {
    try {
      const debug = await assistant.getDomDebug();
      res.json(debug);
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/chats/:chatId/pending", async (req, res, next) => {
    try {
      const item = await storage.getPendingReply(req.params.chatId);
      res.json({ item });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/chats/:chatId/select-suggestion", async (req, res, next) => {
    try {
      const item = await storage.selectSuggestion(req.params.chatId, req.body.suggestionId);
      if (!item) {
        return res.status(404).json({ error: "Suggestion not found" });
      }
      res.json({ item });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/chats/:chatId/send", async (req, res, next) => {
    try {
      const chatId = req.params.chatId;
      const pending = await storage.getPendingReply(chatId);
      const text = String(req.body.text || pending?.suggestedReply || "").trim();
      if (!text) {
        return res.status(400).json({ error: "Reply text is required" });
      }

      if (pending && text !== pending.suggestedReply) {
        await storage.logEvent({
          chatId,
          sender: pending.sender,
          direction: "outgoing",
          text,
          source: "manual",
          status: "edited",
        });
      }

      await assistant.sendReply(chatId, text, "manual");
      res.json({ ok: true });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/chats/:chatId/ignore", async (req, res, next) => {
    try {
      const ok = await assistant.ignoreReply(req.params.chatId, req.body.reason);
      res.json({ ok });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/settings/mode", async (req, res, next) => {
    try {
      const mode = String(req.body.mode || "").toLowerCase();
      const settings = await storage.updateSettings({ mode });
      res.json(settings);
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/settings/auto-send-threshold", async (req, res, next) => {
    try {
      const autoSendThreshold = Number(req.body.autoSendThreshold);
      if (!Number.isFinite(autoSendThreshold)) {
        return res.status(400).json({ error: "autoSendThreshold must be a number" });
      }

      const settings = await storage.updateSettings({ autoSendThreshold });
      res.json(settings);
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/settings/manual-override", async (req, res, next) => {
    try {
      const manualOverride = Boolean(req.body.manualOverride);
      const settings = await storage.updateSettings({ manualOverride });
      res.json(settings);
    } catch (error) {
      next(error);
    }
  });

  app.use((error, req, res, next) => {
    logger.error("API error", error.message);
    res.status(500).json({ error: error.message || "Internal server error" });
  });

  return app;
}

module.exports = { createApp };
