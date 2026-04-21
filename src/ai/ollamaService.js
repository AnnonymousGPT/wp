class OllamaService {
  constructor({ config, logger }) {
    this.config = config;
    this.logger = logger;
  }

  async generateReply({ messages }) {
    if (this.config.logRawLlm) {
      const latestUserMessage = [...messages].reverse().find((entry) => entry.role === "user");
      this.logger.info("LLM request", {
        model: this.config.ollamaModel,
        promptMessages: messages.length,
        latestUserMessage: latestUserMessage ? latestUserMessage.content : "",
      });
    }

    const response = await fetch(`${this.config.ollamaBaseUrl}/api/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: this.config.ollamaModel,
        stream: false,
        messages,
        options: {
          temperature: 0.7,
          num_predict: 80,
        },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Ollama error ${response.status}: ${errorText}`);
    }

    const payload = await response.json();
    const content = payload && payload.message ? payload.message.content : "";
    const rawReply = String(content || "").trim();

    if (this.config.logRawLlm) {
      this.logger.info("LLM raw response", {
        rawReply,
      });
    } else {
      this.logger.info("Generated reply from Ollama");
    }

    return rawReply;
  }
}

module.exports = { OllamaService };
