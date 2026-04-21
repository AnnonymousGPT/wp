const puppeteer = require("puppeteer");

const { MODE, STATUS } = require("../shared/constants");
const { randomInt, sleep } = require("../shared/utils");
const { buildOverlayScript } = require("../ui/overlay");
const {
  WHATSAPP_URL,
  listUnreadChats,
  openChatByTitle,
  getActiveChatMessagePayload,
  inspectActiveChatDom,
} = require("./dom");

class WhatsAppAssistant {
  constructor({ config, storage, replyService, logger }) {
    this.config = config;
    this.storage = storage;
    this.replyService = replyService;
    this.logger = logger;
    this.browser = null;
    this.page = null;
    this.watchInterval = null;
    this.ready = false;
    this.lastGlobalSendAt = 0;
    this.activity = {
      phase: "starting",
      detail: "Launching browser",
      updatedAt: new Date().toISOString(),
    };
    this.lastDomDebug = null;
  }

  async start() {
    this.browser = await puppeteer.launch({
      headless: this.config.headless,
      userDataDir: this.config.waProfileDir,
      defaultViewport: null,
      args: ["--start-maximized", "--disable-session-crashed-bubble"],
    });

    const pages = await this.browser.pages();
    this.page = pages.find((page) => !page.isClosed()) || await this.browser.newPage();

    for (const page of pages) {
      if (page !== this.page) {
        const url = page.url();
        if (url === "about:blank" || url.startsWith("chrome-error://")) {
          await page.close().catch(() => {});
        }
      }
    }

    await this.page.goto(WHATSAPP_URL, { waitUntil: "domcontentloaded" });
    await this.page.waitForSelector("body", { timeout: 60000 });

    await this.waitForWhatsAppReady();
    await this.injectOverlay();
    this.startPolling();
  }

  async waitForWhatsAppReady() {
    this.logger.info("Waiting for WhatsApp Web session");
    this.setActivity("waiting", "Waiting for WhatsApp Web");
    await this.refreshReadyState();
    if (this.ready) {
      this.logger.info("WhatsApp Web is ready");
      this.setActivity("idle", "Waiting for incoming messages");
    } else {
      this.logger.info("WhatsApp Web opened but chat pane is not ready yet");
    }
  }

  async injectOverlay() {
    await this.page.exposeFunction("__waAssistantReadStatus", async () => this.getStatus());
    await this.page.exposeFunction("__waAssistantReadPending", async () => {
      return { items: await this.storage.listPendingReplies() };
    });
    await this.page.exposeFunction("__waAssistantSetMode", async (mode) => {
      return this.storage.updateSettings({ mode });
    });
    await this.page.exposeFunction("__waAssistantSend", async ({ chatId, text }) => {
      await this.sendReply(chatId, text, "manual");
      return { ok: true };
    });
    await this.page.exposeFunction("__waAssistantIgnore", async ({ chatId, reason }) => {
      const ok = await this.ignoreReply(chatId, reason);
      return { ok };
    });
    await this.page.exposeFunction("__waAssistantSelectSuggestion", async ({ chatId, suggestionId }) => {
      return this.storage.selectSuggestion(chatId, suggestionId);
    });

    await this.page.evaluate((scriptSource) => {
      const runner = new Function(scriptSource);
      runner();
    }, buildOverlayScript());
    this.logger.info("Overlay injected");
  }

  startPolling() {
    this.watchInterval = setInterval(() => {
      this.pollIncomingMessages().catch((error) => {
        this.logger.error("Polling failed", error.message);
      });
    }, this.config.pollIntervalMs);
  }

  async pollIncomingMessages() {
    if (!this.page || this.page.isClosed()) {
      this.ready = false;
      return;
    }

    if (!this.ready) {
      await this.refreshReadyState();
      if (!this.ready) {
        return;
      }
    }

    this.setActivity("idle", "Waiting for incoming messages");
    const unreadChats = await this.page.evaluate(listUnreadChats);
    for (const unreadChat of unreadChats) {
      const opened = await this.openChat(unreadChat.chatId);
      if (!opened) {
        continue;
      }

      await sleep(900);
      const latest = await this.page.evaluate(getActiveChatMessagePayload);
      await this.processIncomingPayload(latest);
    }

    const activePayload = await this.page.evaluate(getActiveChatMessagePayload);
    await this.processIncomingPayload(activePayload);
  }

  async processIncomingPayload(latest) {
    if (!latest || !latest.messageId || !latest.text) {
      this.lastDomDebug = await this.debugActiveChatDom();
      return;
    }

    this.setActivity("received", `New message from ${latest.sender}`);

    const { chat, inserted } = await this.storage.appendMessage(latest.chatId, {
      id: latest.messageId,
      messageId: latest.messageId,
      sender: latest.sender,
      direction: "incoming",
      text: latest.text,
      timestamp: latest.timestamp,
      source: "whatsapp",
      status: STATUS.RECEIVED,
    });

    if (!inserted) {
      return;
    }

    const alreadyPending = chat.pending && chat.pending.incomingMessageId === latest.messageId;
    if (alreadyPending) {
      return;
    }

    await this.storage.logEvent({
      chatId: latest.chatId,
      sender: latest.sender,
      direction: "incoming",
      text: latest.text,
      source: "whatsapp",
      status: STATUS.RECEIVED,
      incomingMessageId: latest.messageId,
    });

    this.setActivity("thinking", `Generating reply for ${latest.sender}`);
    const suggestion = await this.replyService.generateSuggestion(latest);
    this.setActivity("ready", `Reply ready for ${latest.sender}`);
    if (suggestion.route === MODE.AUTO) {
      await this.attemptAutoSend(suggestion);
    }
  }

  async openChat(chatId) {
    const opened = await this.page.evaluate(openChatByTitle, chatId);
    if (!opened) {
      this.logger.warn("Unable to find chat in sidebar", { chatId });
    }
    return opened;
  }

  async attemptAutoSend(suggestion) {
    const settings = await this.storage.getSettings();
    if (settings.manualOverride) {
      await this.blockSuggestion(suggestion, "manual-override");
      return;
    }

    const now = Date.now();
    const lastAutoSendAt = await this.storage.getLastAutoSendAt(suggestion.chatId);
    const lastChatSendMs = lastAutoSendAt ? new Date(lastAutoSendAt).getTime() : 0;
    const lastHourIso = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const autoSendCount = await this.storage.getAutoSendCountSince(lastHourIso);

    if (now - this.lastGlobalSendAt < settings.globalMinIntervalMs) {
      await this.blockSuggestion(suggestion, "global-cooldown");
      return;
    }

    if (lastChatSendMs && now - lastChatSendMs < settings.perChatCooldownMs) {
      await this.blockSuggestion(suggestion, "chat-cooldown");
      return;
    }

    if (autoSendCount >= settings.maxAutoSendsPerHour) {
      await this.blockSuggestion(suggestion, "hourly-limit");
      return;
    }

    const duplicate = await this.storage.wasReplyRecentlySent(suggestion.chatId, suggestion.suggestedReply);
    if (duplicate) {
      await this.blockSuggestion(suggestion, "duplicate-reply");
      return;
    }

    const readDelay = randomInt(this.config.readDelayMinMs, this.config.readDelayMaxMs);
    this.setActivity("delaying", `Waiting ${readDelay}ms before auto-send`);
    await sleep(readDelay);
    await this.sendReply(suggestion.chatId, suggestion.suggestedReply, "auto");
  }

  async blockSuggestion(suggestion, reason) {
    await this.storage.logEvent({
      chatId: suggestion.chatId,
      sender: suggestion.sender,
      direction: "outgoing",
      text: suggestion.suggestedReply,
      source: "auto",
      status: STATUS.BLOCKED,
      confidence: suggestion.confidence,
      reason,
    });
    this.logger.warn("Auto-send blocked", { chatId: suggestion.chatId, reason });
  }

  async sendReply(chatId, text, source = "manual") {
    if (!this.page) {
      throw new Error("WhatsApp page is not initialized");
    }

    const pending = await this.storage.getPendingReply(chatId);
    if (!pending && source !== "manual") {
      throw new Error(`No pending reply for chat ${chatId}`);
    }

    const delay = randomInt(this.config.minTypingDelayMs, this.config.maxTypingDelayMs);
    this.setActivity("sending", `Typing reply for ${chatId}`);
    await this.openChat(chatId);

    await sleep(1200);
    await this.page.waitForSelector("footer [contenteditable='true']", { timeout: 15000 });
    await this.page.focus("footer [contenteditable='true']");
    await this.page.keyboard.type(text, { delay: Math.max(40, Math.floor(delay / Math.max(text.length, 1))) });
    await sleep(delay);
    await this.page.keyboard.press("Enter");

    this.lastGlobalSendAt = Date.now();
    await this.storage.markReplySent(chatId, text, source);
    if (pending) {
      await this.storage.addLearnedReply({
        chatId,
        incomingText: pending.incomingText,
        incomingKind: pending.incomingKind || "general",
        replyText: text,
      });
    }
    await this.storage.logEvent({
      chatId,
      sender: "assistant",
      direction: "outgoing",
      text,
      source,
      status: STATUS.SENT,
    });

    this.logger.info("Reply sent", { chatId, source });
    this.setActivity("idle", "Waiting for incoming messages");
  }

  async ignoreReply(chatId, reason = "ignored") {
    const pending = await this.storage.getPendingReply(chatId);
    if (!pending) {
      return false;
    }

    await this.storage.clearPendingReply(chatId);
    await this.storage.logEvent({
      chatId,
      sender: pending.sender,
      direction: "outgoing",
      text: pending.suggestedReply,
      source: "manual",
      status: STATUS.IGNORED,
      reason,
    });
    this.setActivity("idle", "Waiting for incoming messages");
    return true;
  }

  async getStatus() {
    if (this.page && !this.page.isClosed()) {
      await this.refreshReadyState();
    }

    const settings = await this.storage.getSettings();
    return {
      whatsapp: {
        ready: this.ready,
        url: this.page ? this.page.url() : null,
        title: this.page ? await this.page.title().catch(() => null) : null,
      },
      assistant: this.activity,
      debug: {
        lastDomDebug: this.lastDomDebug,
      },
      settings,
    };
  }

  async close() {
    if (this.watchInterval) {
      clearInterval(this.watchInterval);
    }
    if (this.browser) {
      await this.browser.close();
    }
  }

  async refreshReadyState() {
    if (!this.page || this.page.isClosed()) {
      this.ready = false;
      return false;
    }

    try {
      const state = await this.page.evaluate(() => {
        const hasPane = Boolean(document.querySelector("#pane-side"));
        const hasQr = Boolean(document.querySelector("canvas[aria-label], [data-ref], div[data-testid='qrcode']"));
        return {
          hasPane,
          hasQr,
          url: window.location.href,
        };
      });

      this.ready = state.hasPane;
      if (state.hasQr && !state.hasPane) {
        this.logger.info("WhatsApp is waiting for QR scan");
        this.setActivity("waiting", "Waiting for QR scan");
      } else if (state.hasPane) {
        this.setActivity("idle", "Waiting for incoming messages");
      }
      return this.ready;
    } catch (error) {
      this.ready = false;
      this.logger.warn("Could not refresh WhatsApp ready state", error.message);
      this.setActivity("offline", "WhatsApp page unavailable");
      return false;
    }
  }

  setActivity(phase, detail) {
    this.activity = {
      phase,
      detail,
      updatedAt: new Date().toISOString(),
    };
  }

  async debugActiveChatDom() {
    if (!this.page || this.page.isClosed()) {
      return null;
    }

    try {
      return await this.page.evaluate(inspectActiveChatDom);
    } catch (error) {
      return {
        error: error.message,
      };
    }
  }

  async getDomDebug() {
    const liveSnapshot = await this.debugActiveChatDom();
    return {
      page: {
        url: this.page ? this.page.url() : null,
        title: this.page ? await this.page.title().catch(() => null) : null,
        ready: this.ready,
      },
      assistant: this.activity,
      snapshot: liveSnapshot,
    };
  }
}

module.exports = { WhatsAppAssistant };
