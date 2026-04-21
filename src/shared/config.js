const path = require("path");

function toNumber(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function toBoolean(value, fallback) {
  if (value === undefined) {
    return fallback;
  }

  return String(value).toLowerCase() === "true";
}

const rootDir = process.cwd();
const dataDir = path.join(rootDir, "data");

const config = {
  rootDir,
  dataDir,
  chatsDir: path.join(dataDir, "chats"),
  eventsFile: path.join(dataDir, "events.jsonl"),
  settingsFile: path.join(dataDir, "settings.json"),
  learnedRepliesFile: path.join(dataDir, "learned-replies.json"),
  port: toNumber(process.env.PORT, 3000),
  ollamaBaseUrl: process.env.OLLAMA_BASE_URL || "http://127.0.0.1:11434",
  ollamaModel: process.env.OLLAMA_MODEL || "phi3:latest",
  defaultMode: (process.env.DEFAULT_MODE || "suggest").toLowerCase() === "auto" ? "auto" : "suggest",
  autoSendThreshold: toNumber(process.env.AUTO_SEND_THRESHOLD, 0.84),
  minTypingDelayMs: toNumber(process.env.MIN_TYPING_DELAY_MS, 2000),
  maxTypingDelayMs: toNumber(process.env.MAX_TYPING_DELAY_MS, 10000),
  chatContextLimit: toNumber(process.env.CHAT_CONTEXT_LIMIT, 8),
  globalMinIntervalMs: toNumber(process.env.GLOBAL_MIN_INTERVAL_MS, 25000),
  perChatCooldownMs: toNumber(process.env.PER_CHAT_COOLDOWN_MS, 90000),
  maxAutoSendsPerHour: toNumber(process.env.MAX_AUTO_SENDS_PER_HOUR, 12),
  waProfileDir: path.resolve(rootDir, process.env.WA_PROFILE_DIR || ".wa-profile"),
  headless: toBoolean(process.env.HEADLESS, false),
  pollIntervalMs: toNumber(process.env.POLL_INTERVAL_MS, 2500),
  readDelayMinMs: toNumber(process.env.READ_DELAY_MIN_MS, 1500),
  readDelayMaxMs: toNumber(process.env.READ_DELAY_MAX_MS, 6000),
  logRawLlm: toBoolean(process.env.LOG_RAW_LLM, true),
};

module.exports = { config };
