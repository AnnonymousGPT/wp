function scoreReply({ incomingText, replyText, contextMessages }) {
  let score = 0.55;
  const reply = (replyText || "").trim();
  const incoming = (incomingText || "").trim();
  const contextSize = Array.isArray(contextMessages) ? contextMessages.length : 0;

  if (!reply) {
    return 0;
  }

  const lineCount = reply.split("\n").filter(Boolean).length;
  const wordCount = reply.split(/\s+/).filter(Boolean).length;
  const questionMarks = (reply.match(/\?/g) || []).length;

  if (wordCount <= 12) score += 0.18;
  if (lineCount <= 2) score += 0.12;
  if (contextSize >= 3) score += 0.05;
  if (incoming.length > 0 && incoming.length <= 80) score += 0.04;

  if (questionMarks > 1) score -= 0.18;
  if (lineCount > 2) score -= 0.25;
  if (wordCount > 22) score -= 0.15;
  if (/as an ai|i can't|cannot|unable to|language model/i.test(reply)) score -= 0.45;
  if (/maybe|not sure|unsure|probably|perhaps/i.test(reply)) score -= 0.18;
  if (/^\s*(what|why|when|where|kaise|kya)\b/i.test(reply)) score -= 0.08;
  if (/["“”]/.test(reply)) score -= 0.15;
  if (/[^\x00-\x7F]/.test(reply)) score -= 0.35;
  if (/\b(chut|madarchod|bhosd|mc\b|bc\b|fuck|shit)\b/i.test(reply)) score -= 0.5;
  if (/what's up|how can i help/i.test(reply) && /[a-z]/i.test(incoming)) score -= 0.08;

  return Math.max(0, Math.min(0.99, Number(score.toFixed(2))));
}

function shouldForceSuggest({ replyText, confidence, threshold }) {
  const reply = (replyText || "").trim();
  const lineCount = reply.split("\n").filter(Boolean).length;
  const questionMarks = (reply.match(/\?/g) || []).length;

  if (!reply) return true;
  if (confidence < threshold) return true;
  if (lineCount > 2) return true;
  if (questionMarks > 1) return true;
  if (/maybe|not sure|unsure|perhaps|depends/i.test(reply)) return true;
  if (/[^\x00-\x7F]/.test(reply)) return true;
  if (/["“”]/.test(reply)) return true;
  if (/\b(chut|madarchod|bhosd|mc\b|bc\b|fuck|shit)\b/i.test(reply)) return true;
  return false;
}

module.exports = {
  scoreReply,
  shouldForceSuggest,
};
