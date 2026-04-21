require("dotenv").config();

const { createApp } = require("./server/app");
const { WhatsAppAssistant } = require("./automation/whatsappClient");
const { Storage } = require("./storage/storage");
const { OllamaService } = require("./ai/ollamaService");
const { ReplyService } = require("./ai/replyService");
const { createLogger } = require("./shared/logger");
const { config } = require("./shared/config");

async function main() {
  const logger = createLogger("main");
  const storage = new Storage({ config });
  await storage.initialize();

  const ollama = new OllamaService({ config, logger: createLogger("ollama") });
  const replyService = new ReplyService({
    config,
    storage,
    ollama,
    logger: createLogger("reply"),
  });

  const assistant = new WhatsAppAssistant({
    config,
    storage,
    replyService,
    logger: createLogger("assistant"),
  });

  const app = createApp({
    config,
    storage,
    assistant,
    replyService,
    logger: createLogger("api"),
  });

  const server = app.listen(config.port, () => {
    logger.info(`API listening on http://localhost:${config.port}`);
  });

  const shutdown = async (signal) => {
    logger.info(`Shutting down after ${signal}`);
    server.close();
    await assistant.close();
    process.exit(0);
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));

  await assistant.start();
}

main().catch((error) => {
  console.error("[fatal]", error);
  process.exit(1);
});
