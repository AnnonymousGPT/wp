const fs = require("fs/promises");
const path = require("path");

const { MODE, STATUS } = require("../shared/constants");
const { createId, sanitizeFileName, hashText } = require("../shared/utils");

class Storage {
  constructor({ config }) {
    this.config = config;
    this.settingsCache = null;
  }

  async initialize() {
    await fs.mkdir(this.config.dataDir, { recursive: true });
    await fs.mkdir(this.config.chatsDir, { recursive: true });
    await this.ensureSettings();
    await this.ensureEventsFile();
    await this.ensureLearnedRepliesFile();
  }

  async ensureSettings() {
    try {
      const raw = await fs.readFile(this.config.settingsFile, "utf8");
      this.settingsCache = JSON.parse(raw);
    } catch (error) {
      if (error.code !== "ENOENT") {
        throw error;
      }

      this.settingsCache = {
        mode: this.config.defaultMode,
        autoSendThreshold: this.config.autoSendThreshold,
        minTypingDelayMs: this.config.minTypingDelayMs,
        maxTypingDelayMs: this.config.maxTypingDelayMs,
        chatContextLimit: this.config.chatContextLimit,
        globalMinIntervalMs: this.config.globalMinIntervalMs,
        perChatCooldownMs: this.config.perChatCooldownMs,
        maxAutoSendsPerHour: this.config.maxAutoSendsPerHour,
        manualOverride: false,
      };
      await this.persistSettings();
    }
  }

  async ensureEventsFile() {
    try {
      await fs.access(this.config.eventsFile);
    } catch (error) {
      if (error.code !== "ENOENT") {
        throw error;
      }

      await fs.writeFile(this.config.eventsFile, "", "utf8");
    }
  }

  async ensureLearnedRepliesFile() {
    try {
      await fs.access(this.config.learnedRepliesFile);
    } catch (error) {
      if (error.code !== "ENOENT") {
        throw error;
      }

      await fs.writeFile(this.config.learnedRepliesFile, "[]", "utf8");
    }
  }

  async persistSettings() {
    await fs.writeFile(this.config.settingsFile, JSON.stringify(this.settingsCache, null, 2), "utf8");
  }

  async getSettings() {
    if (!this.settingsCache) {
      await this.ensureSettings();
    }

    return { ...this.settingsCache };
  }

  async updateSettings(patch) {
    const current = await this.getSettings();
    this.settingsCache = { ...current, ...patch };
    if (![MODE.SUGGEST, MODE.AUTO].includes(this.settingsCache.mode)) {
      this.settingsCache.mode = MODE.SUGGEST;
    }
    await this.persistSettings();
    return this.getSettings();
  }

  getChatFile(chatId) {
    return path.join(this.config.chatsDir, `${sanitizeFileName(chatId)}.json`);
  }

  async readChat(chatId) {
    const file = this.getChatFile(chatId);
    try {
      const raw = await fs.readFile(file, "utf8");
      return JSON.parse(raw);
    } catch (error) {
      if (error.code === "ENOENT") {
        return {
          chatId,
          messages: [],
          pending: null,
          lastReplyHash: null,
          lastAutoSendAt: null,
        };
      }

      throw error;
    }
  }

  async writeChat(chatId, data) {
    const file = this.getChatFile(chatId);
    await fs.writeFile(file, JSON.stringify(data, null, 2), "utf8");
  }

  async appendMessage(chatId, message) {
    const chat = await this.readChat(chatId);
    const exists = chat.messages.some((entry) => entry.messageId === message.messageId);
    if (!exists) {
      chat.messages.push(message);
      chat.messages = chat.messages.slice(-50);
      await this.writeChat(chatId, chat);
    }

    return {
      chat,
      inserted: !exists,
    };
  }

  async getRecentMessages(chatId, limit) {
    const chat = await this.readChat(chatId);
    return chat.messages.slice(-limit);
  }

  async setPendingReply(chatId, pending) {
    const chat = await this.readChat(chatId);
    chat.pending = pending;
    await this.writeChat(chatId, chat);
    return pending;
  }

  async clearPendingReply(chatId) {
    const chat = await this.readChat(chatId);
    chat.pending = null;
    await this.writeChat(chatId, chat);
  }

  async getPendingReply(chatId) {
    const chat = await this.readChat(chatId);
    return chat.pending;
  }

  async markReplySent(chatId, text, source) {
    const chat = await this.readChat(chatId);
    chat.lastReplyHash = hashText(text);
    chat.lastAutoSendAt = new Date().toISOString();
    chat.messages.push({
      id: createId("msg"),
      messageId: createId("sent"),
      sender: "assistant",
      direction: "outgoing",
      text,
      timestamp: new Date().toISOString(),
      source,
      status: STATUS.SENT,
    });
    chat.messages = chat.messages.slice(-50);
    chat.pending = null;
    await this.writeChat(chatId, chat);
  }

  async wasReplyRecentlySent(chatId, text) {
    const chat = await this.readChat(chatId);
    return chat.lastReplyHash && chat.lastReplyHash === hashText(text);
  }

  async getLastAutoSendAt(chatId) {
    const chat = await this.readChat(chatId);
    return chat.lastAutoSendAt;
  }

  async listPendingReplies() {
    const files = await fs.readdir(this.config.chatsDir);
    const pending = [];
    for (const file of files) {
      const raw = await fs.readFile(path.join(this.config.chatsDir, file), "utf8");
      const chat = JSON.parse(raw);
      if (chat.pending) {
        pending.push(chat.pending);
      }
    }
    return pending.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  async selectSuggestion(chatId, suggestionId) {
    const chat = await this.readChat(chatId);
    if (!chat.pending || !Array.isArray(chat.pending.suggestions)) {
      return null;
    }

    const selected = chat.pending.suggestions.find((item) => item.id === suggestionId);
    if (!selected) {
      return null;
    }

    chat.pending.selectedSuggestionId = selected.id;
    chat.pending.suggestedReply = selected.text;
    chat.pending.confidence = selected.confidence;
    await this.writeChat(chatId, chat);
    return chat.pending;
  }

  async logEvent(event) {
    const record = {
      id: event.id || createId("evt"),
      timestamp: event.timestamp || new Date().toISOString(),
      ...event,
    };
    await fs.appendFile(this.config.eventsFile, `${JSON.stringify(record)}\n`, "utf8");
    return record;
  }

  async getRecentEvents(limit = 200) {
    try {
      const raw = await fs.readFile(this.config.eventsFile, "utf8");
      return raw
        .trim()
        .split("\n")
        .filter(Boolean)
        .map((line) => JSON.parse(line))
        .slice(-limit);
    } catch (error) {
      if (error.code === "ENOENT") {
        return [];
      }
      throw error;
    }
  }

  async getLearnedReplies() {
    try {
      const raw = await fs.readFile(this.config.learnedRepliesFile, "utf8");
      return JSON.parse(raw);
    } catch (error) {
      if (error.code === "ENOENT") {
        return [];
      }
      throw error;
    }
  }

  async addLearnedReply(entry) {
    const existing = await this.getLearnedReplies();
    const duplicate = existing.find((item) =>
      item.incomingText === entry.incomingText &&
      item.replyText === entry.replyText &&
      item.incomingKind === entry.incomingKind
    );

    if (duplicate) {
      duplicate.usedCount = (duplicate.usedCount || 1) + 1;
      duplicate.updatedAt = new Date().toISOString();
    } else {
      existing.push({
        ...entry,
        id: createId("learned"),
        usedCount: 1,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    }

    const trimmed = existing.slice(-300);
    await fs.writeFile(this.config.learnedRepliesFile, JSON.stringify(trimmed, null, 2), "utf8");
    return trimmed;
  }

  async findLearnedReplies({ incomingText, incomingKind, limit = 3 }) {
    const existing = await this.getLearnedReplies();
    const lower = String(incomingText || "").toLowerCase();
    const incomingWords = Array.from(new Set(lower.split(/\s+/).filter((word) => word && word.length > 2)));

    return existing
      .map((item) => {
        const itemLower = item.incomingText.toLowerCase();
        const itemWords = Array.from(new Set(itemLower.split(/\s+/).filter((word) => word && word.length > 2)));
        const overlap = itemWords.filter((word) => incomingWords.includes(word)).length;
        const exactMatch = itemLower === lower;
        const substringMatch = lower.includes(itemLower) || itemLower.includes(lower);
        let score = 0;
        if (item.incomingKind === incomingKind) score += 5;
        if (exactMatch) score += 10;
        if (substringMatch) score += 4;
        score += Math.min(overlap, 5);

        const strongMatch = exactMatch || (item.incomingKind === incomingKind && overlap >= 3) || (substringMatch && overlap >= 2);
        if (!strongMatch) {
          return { ...item, score: 0 };
        }

        score += Math.min(item.usedCount || 0, 2);
        return { ...item, score, overlap, exactMatch };
      })
      .filter((item) => item.score >= 9)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
  }

  async getAutoSendCountSince(isoDate) {
    const events = await this.getRecentEvents(1000);
    return events.filter((event) => event.status === STATUS.SENT && event.source === "auto" && event.timestamp >= isoDate).length;
  }
}

module.exports = { Storage };
