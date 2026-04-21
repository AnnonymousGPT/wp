const { SYSTEM_PROMPT, AGENT_RULES, STATUS, MODE, FILLERS } = require("../shared/constants");
const { createId, randomInt } = require("../shared/utils");
const { scoreReply, shouldForceSuggest } = require("./confidence");
const { normalizeIncomingText, classifyIncomingText, getCuratedReplies } = require("./messageHeuristics");
const { getKnowledgeExamples, renderKnowledgeExamples } = require("./hinglishKnowledge");

const FINANCE_KINDS = new Set([
  "od_docs",
  "od_docs_followup",
  "od_eligibility",
  "od_interest",
  "od_benefits",
  "od_general",
  "sales_objection",
]);

class ReplyService {
  constructor({ config, storage, ollama, logger }) {
    this.config = config;
    this.storage = storage;
    this.ollama = ollama;
    this.logger = logger;
  }

  buildMessages({ contextMessages, incomingMessage }) {
    const messages = [{ role: "system", content: SYSTEM_PROMPT }];

    for (const entry of contextMessages) {
      messages.push({
        role: entry.direction === "outgoing" ? "assistant" : "user",
        content: entry.text,
      });
    }

    messages.push({
      role: "user",
      content: incomingMessage.text,
    });

    return messages;
  }

  buildCandidatePrompt({ contextMessages, incomingMessage, incomingKind }) {
    const conversation = contextMessages
      .map((entry) => `${entry.direction === "outgoing" ? "Me" : incomingMessage.sender}: ${entry.text}`)
      .join("\n");
    const knowledgeEntries = getKnowledgeExamples({
      incomingKind,
      incomingText: incomingMessage.text,
      limit: 3,
    });
    const knowledgeBlock = renderKnowledgeExamples(knowledgeEntries);

    return [
      {
        role: "system",
        content: `${SYSTEM_PROMPT}
${AGENT_RULES}

Return exactly 3 short reply options.
Rules:
- Each option must feel human and WhatsApp-like
- Keep each option on one line
- Do not add numbering, labels, or explanations
- Prefer natural Hinglish
- Use the examples only as style guidance, do not copy them word-for-word unless naturally fitting
- Avoid repeating the incoming message
- If the incoming message is rude, de-escalate calmly
- Never use abusive words
- Never use quotes
- If the topic is finance, overdraft, eligibility, documents, interest, or charges, sound like a sales advisor
- For finance leads, answer clearly and briefly, then move the chat forward
- In finance chats, prefer natural Indian Hinglish like "lagta hai", "depend karta hai", "aap salaried ho ya business?"
- Avoid stiff English phrases like "documentation required", "policy check", "could suffice", "based on profile check by us"
- If the lead asks about documents, mention 2-4 common docs and at most one short follow-up
- Do not promise approval or fake exact bank terms`,
      },
      {
        role: "user",
        content: `Recent chat:
${conversation || "(no prior context)"}

Relevant Hinglish examples:
${knowledgeBlock || "(no direct examples matched)"}

Incoming message from ${incomingMessage.sender}:
${incomingMessage.text}

Give exactly 3 distinct reply options separated by new lines only.`,
      },
    ];
  }

  humanizeReply(replyText, options = {}) {
    const { allowFiller = true } = options;
    let reply = String(replyText || "").trim();
    if (!reply) {
      return reply;
    }

    reply = reply
      .replace(/\r/g, "")
      .replace(/\*\*/g, "")
      .replace(/^\d+[\).\-\s]+/g, "")
      .replace(/^assistant\s*:\s*/i, "")
      .replace(/^reply\s*:\s*/i, "")
      .replace(/^["'“”]+|["'“”]+$/g, "")
      .replace(/\n{2,}[\s\S]*$/, "")
      .trim();

    const firstTwoLines = reply
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .slice(0, 2);
    reply = firstTwoLines.join("\n");

    if (/how can i assist you today|as an ai|philosophical discourse|instruction with added complexity/i.test(reply)) {
      reply = "";
    }

    if (reply && allowFiller && Math.random() < 0.18) {
      const filler = FILLERS[randomInt(0, FILLERS.length - 1)];
      reply = `${filler}, ${reply}`;
    }

    reply = reply
      .replace(/[^\x00-\x7F]/g, "")
      .replace(/\s{2,}/g, " ")
      .trim();
    return reply;
  }

  parseCandidateLines(rawReply) {
    return String(rawReply || "")
      .replace(/\|\|\|/g, "\n")
      .replace(/\s\|\s/g, "\n")
      .replace(/\|/g, "\n")
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => line.replace(/^\d+[\).\-\s]+/, "").trim())
      .filter((line) => !/^recent chat:|^incoming message/i.test(line));
  }

  dedupeCandidates(replies) {
    const seen = new Set();
    const output = [];
    for (const reply of replies) {
      const key = reply.toLowerCase();
      if (!key || seen.has(key)) {
        continue;
      }
      seen.add(key);
      output.push(reply);
    }
    return output;
  }

  rankCandidates({ candidates, incomingText, contextMessages }) {
    return candidates
      .map((replyText, index) => {
        const confidence = scoreReply({
          incomingText,
          replyText,
          contextMessages,
        });

        let score = confidence;
        if (replyText.includes("?")) score += 0.03;
        if (replyText.length > 95) score -= 0.08;
        if (/haan|theek|bolo|done|milte|free/i.test(replyText)) score += 0.04;
        if (/what's up|how can i help|what seems to be the problem/i.test(replyText)) score -= 0.18;
        if (/oops/i.test(replyText)) score -= 0.05;
        if (/\//.test(replyText)) score -= 0.12;
        if (!/[?.!]$/.test(replyText)) score -= 0.04;

        return {
          id: createId(`option${index + 1}`),
          text: replyText,
          confidence: Math.max(0, Math.min(0.99, Number(score.toFixed(2)))),
        };
      })
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, 3);
  }

  isUsableReply(replyText) {
    const reply = String(replyText || "").trim();
    if (!reply) {
      return false;
    }

    const words = reply.split(/\s+/).filter(Boolean);
    if (words.length > 34) {
      return false;
    }

    if (/instruction with added complexity|philosophical discourse|as an ai|assist you today/i.test(reply)) {
      return false;
    }

    if (/[^a-z0-9?,.!'\s\n-]/i.test(reply) && words.length > 16) {
      return false;
    }

    if (reply.length > 220) {
      return false;
    }

    if (/[^\x00-\x7F]/.test(reply)) {
      return false;
    }

    if (/\b(chut|madarchod|bhosd|mc\b|bc\b|fuck|shit)\b/i.test(reply)) {
      return false;
    }

    if (/^".*"$/g.test(reply) || /what's up\?"?hey/i.test(reply)) {
      return false;
    }

    if (/\b(unless|because|and|or|but|if|when|then|so|that|it)\s*$/i.test(reply)) {
      return false;
    }

    if (reply.length < 3) {
      return false;
    }

    return true;
  }

  getFallbackReply(incomingText) {
    if (/\?$/.test(String(incomingText || "").trim())) {
      return "Haan bolo?";
    }

    return "Acha, bolo?";
  }

  getFallbackReplies(incomingText) {
    const question = /\?$/.test(String(incomingText || "").trim());
    return question
      ? ["Haan bolo?", "Haan, batao?", "Bol na, kya hua?"]
      : ["Acha, bolo?", "Haan theek, bolo", "Hmm, batao?"];
  }

  async generateSuggestion(incomingMessage) {
    const settings = await this.storage.getSettings();
    const normalizedIncomingText = normalizeIncomingText(incomingMessage.text);
    const incomingKind = classifyIncomingText(normalizedIncomingText);
    const contextMessages = await this.storage.getRecentMessages(
      incomingMessage.chatId,
      settings.chatContextLimit || this.config.chatContextLimit
    );
    const learnedReplies = await this.storage.findLearnedReplies({
      incomingText: normalizedIncomingText,
      incomingKind,
      limit: 3,
    });

    let replyText = "";
    let rawReply = "";
    let replySource = "ollama";
    let rankedOptions = [];
    const promptMessages = this.buildCandidatePrompt({
      contextMessages,
      incomingMessage: {
        ...incomingMessage,
        text: normalizedIncomingText,
      },
      incomingKind,
    });
    rawReply = await this.ollama.generateReply({ messages: promptMessages });
    const parsedReplies = this.parseCandidateLines(rawReply)
      .map((reply) => this.humanizeReply(reply, { allowFiller: false }))
      .filter(Boolean)
      .filter((reply) => this.isUsableReply(reply));
    rankedOptions = this.rankCandidates({
      candidates: this.dedupeCandidates(parsedReplies),
      incomingText: normalizedIncomingText,
      contextMessages,
    });

    if (!rankedOptions.length) {
      const learnedCandidates = learnedReplies
        .map((item) => this.humanizeReply(item.replyText, { allowFiller: false }))
        .filter(Boolean)
        .filter((reply) => this.isUsableReply(reply));
      const curatedCandidates = getCuratedReplies(incomingKind)
        .map((reply) => this.humanizeReply(reply, { allowFiller: false }))
        .filter(Boolean)
        .filter((reply) => this.isUsableReply(reply));
      const fallbackCandidates = [...learnedCandidates, ...curatedCandidates, ...this.getFallbackReplies(normalizedIncomingText)];
      rankedOptions = this.rankCandidates({
        candidates: this.dedupeCandidates(fallbackCandidates),
        incomingText: normalizedIncomingText,
        contextMessages,
      });
      replySource = rankedOptions.length ? "fallback" : "ollama";
    }

    replyText = rankedOptions[0]
      ? this.humanizeReply(rankedOptions[0].text, {
          allowFiller: ["greeting", "status", "location", "busy", "call", "meet", "general"].includes(incomingKind),
        })
      : this.getFallbackReply(normalizedIncomingText);

    if (this.config.logRawLlm) {
      this.logger.info("Live reply trace", {
        incomingText: normalizedIncomingText,
        incomingKind,
        source: replySource,
        rawReply: rawReply || null,
        finalReply: replyText,
        options: rankedOptions.map((option) => option.text),
      });
    }

    const confidence = rankedOptions[0]
      ? rankedOptions[0].confidence
      : scoreReply({
          incomingText: normalizedIncomingText,
          replyText,
          contextMessages,
        });
    const boostedConfidence =
      FINANCE_KINDS.has(incomingKind) && replySource === "curated"
        ? Math.max(confidence, 0.91)
        : FINANCE_KINDS.has(incomingKind) && replySource === "learned"
        ? Math.max(confidence, 0.85)
        : confidence;

    const forcedSuggest = shouldForceSuggest({
      replyText,
      confidence: boostedConfidence,
      threshold: settings.autoSendThreshold,
    });

    const suggestion = {
      id: createId("pending"),
      chatId: incomingMessage.chatId,
      sender: incomingMessage.sender,
      incomingMessageId: incomingMessage.messageId,
      incomingText: normalizedIncomingText,
      incomingKind,
      suggestedReply: replyText,
      suggestions: rankedOptions,
      selectedSuggestionId: rankedOptions[0] ? rankedOptions[0].id : null,
      confidence: boostedConfidence,
      route:
        settings.mode === MODE.AUTO &&
        !forcedSuggest &&
        !["abusive", "repetition", "time", "question", "general"].includes(incomingKind)
          ? MODE.AUTO
          : MODE.SUGGEST,
      createdAt: new Date().toISOString(),
      status: STATUS.SUGGESTED,
    };

    await this.storage.setPendingReply(incomingMessage.chatId, suggestion);
    await this.storage.logEvent({
      chatId: incomingMessage.chatId,
      sender: incomingMessage.sender,
      direction: "outgoing",
      text: replyText,
      confidence: boostedConfidence,
      source: "ai",
      status: STATUS.SUGGESTED,
      incomingMessageId: incomingMessage.messageId,
      incomingKind,
    });

    this.logger.info("Prepared reply suggestion", {
      chatId: incomingMessage.chatId,
      confidence: boostedConfidence,
      route: suggestion.route,
      smallTalk: false,
      incomingKind,
      replySource,
    });

    return suggestion;
  }
}

module.exports = { ReplyService };
