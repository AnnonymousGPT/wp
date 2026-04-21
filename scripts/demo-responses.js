require("dotenv").config();

const { config } = require("../src/shared/config");
const { ReplyService } = require("../src/ai/replyService");
const { OllamaService } = require("../src/ai/ollamaService");
const { createLogger } = require("../src/shared/logger");

const demoInputs = [
  "hi",
  "how are you",
  "where are you?",
  "kal milte hain?",
  "busy ho kya?",
  "why are you repeating why are you repeating why are you repeating",
  "Chut maari k Chut maari k Chut maari k",
  "Whats the time right now Whats the time right now",
];

const storageStub = {
  async getSettings() {
    return {
      mode: "suggest",
      autoSendThreshold: config.autoSendThreshold,
      chatContextLimit: config.chatContextLimit,
    };
  },
  async getRecentMessages() {
    return [
      { direction: "incoming", text: "kal ka plan confirm karna tha" },
      { direction: "outgoing", text: "haan bol na" },
    ];
  },
  async setPendingReply() {},
  async logEvent() {},
};

async function main() {
  const ollama = new OllamaService({ config, logger: createLogger("demo-ollama") });
  const replyService = new ReplyService({
    config,
    storage: storageStub,
    ollama,
    logger: createLogger("demo-reply"),
  });

  for (const text of demoInputs) {
    const suggestion = await replyService.generateSuggestion({
      chatId: "demo-chat",
      sender: "Demo Friend",
      messageId: `demo-${text}`,
      text,
    });

    console.log(`INPUT: ${text}`);
    console.log(`REPLY: ${suggestion.suggestedReply}`);
    console.log(`OPTIONS: ${(suggestion.suggestions || []).map((option) => option.text).join(" | ")}`);
    console.log(`CONFIDENCE: ${suggestion.confidence}`);
    console.log(`ROUTE: ${suggestion.route}`);
    console.log("---");
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
