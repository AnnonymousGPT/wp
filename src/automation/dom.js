const WHATSAPP_URL = "https://web.whatsapp.com/";

function listUnreadChats() {
  const rows = Array.from(document.querySelectorAll("#pane-side [role='listitem']"));
  const unreadChats = [];

  for (const row of rows) {
    const titleNode =
      row.querySelector("span[title]") ||
      row.querySelector("[title]") ||
      row.querySelector("div[dir='auto']");
    const chatId = titleNode
      ? (titleNode.getAttribute("title") || titleNode.textContent || "").trim()
      : "";

    if (!chatId) {
      continue;
    }

    const unreadMarker =
      row.querySelector("[aria-label*='unread']") ||
      row.querySelector("[data-testid='icon-unread-count']") ||
      row.querySelector("[data-testid='icon-unread']") ||
      row.querySelector("[data-testid='icon-mention']") ||
      Array.from(row.querySelectorAll("span")).find((node) => /^\d+$/.test((node.textContent || "").trim()) && node.offsetParent);

    if (!unreadMarker) {
      continue;
    }

    unreadChats.push({
      chatId,
      sender: chatId,
    });
  }

  return unreadChats;
}

function openChatByTitle(chatId) {
  const rows = Array.from(document.querySelectorAll("#pane-side [role='listitem']"));
  const match = rows.find((row) => {
    const titleNode =
      row.querySelector("span[title]") ||
      row.querySelector("[title]") ||
      row.querySelector("div[dir='auto']");
    const title = titleNode
      ? (titleNode.getAttribute("title") || titleNode.textContent || "").trim()
      : "";

    return title === chatId;
  });

  if (!match) {
    return false;
  }

  match.click();
  return true;
}

function getActiveChatMessagePayload() {
  function getTextFromContainer(container) {
    const textNodes = Array.from(
      container.querySelectorAll("span.selectable-text.copyable-text, div.copyable-text, [data-pre-plain-text] span")
    );

    const combined = textNodes
      .map((node) => (node.innerText || node.textContent || "").trim())
      .filter(Boolean)
      .join(" ")
      .replace(/\s{2,}/g, " ")
      .trim();

    return combined
      .replace(/\b\d{1,2}:\d{2}\s?(?:am|pm)?\b/gi, "")
      .replace(/\b(?:today|yesterday)\b/gi, "")
      .replace(/\s{2,}/g, " ")
      .trim();
  }

  const sender =
    document.querySelector("header span[title]")?.getAttribute("title") ||
    document.querySelector("header [title]")?.getAttribute("title") ||
    "Unknown";
  const rows = Array.from(document.querySelectorAll(".message-in, div[role='row'] .message-in, [data-id]"));

  for (let index = rows.length - 1; index >= 0; index -= 1) {
    const row = rows[index];
    const incomingContainer = row.classList?.contains("message-in") ? row : row.querySelector(".message-in");
    if (!incomingContainer) {
      continue;
    }

    const text = getTextFromContainer(incomingContainer);
    if (!text) {
      continue;
    }

    const messageShell = incomingContainer.closest("[data-id]") || row.closest("[data-id]") || row;
    const messageId =
      messageShell.getAttribute?.("data-id") ||
      incomingContainer.getAttribute?.("data-id") ||
      incomingContainer.getAttribute?.("data-pre-plain-text") ||
      text;

    return {
      messageId,
      chatId: sender,
      sender,
      text,
      timestamp: new Date().toISOString(),
    };
  }

  return null;
}

function inspectActiveChatDom() {
  function getTextFromContainer(container) {
    const textNodes = Array.from(
      container.querySelectorAll("span.selectable-text.copyable-text, div.copyable-text, [data-pre-plain-text] span")
    );

    const combined = textNodes
      .map((node) => (node.innerText || node.textContent || "").trim())
      .filter(Boolean)
      .join(" ")
      .replace(/\s{2,}/g, " ")
      .trim();

    return combined
      .replace(/\b\d{1,2}:\d{2}\s?(?:am|pm)?\b/gi, "")
      .replace(/\b(?:today|yesterday)\b/gi, "")
      .replace(/\s{2,}/g, " ")
      .trim();
  }

  const sender =
    document.querySelector("header span[title]")?.getAttribute("title") ||
    document.querySelector("header [title]")?.getAttribute("title") ||
    "Unknown";
  const rows = Array.from(document.querySelectorAll(".message-in, .message-out, [data-id]")).slice(-12);

  return {
    sender,
    rowCount: rows.length,
    samples: rows.map((row) => {
      const incoming = row.classList?.contains("message-in") || Boolean(row.querySelector?.(".message-in"));
      const outgoing = row.classList?.contains("message-out") || Boolean(row.querySelector?.(".message-out"));
      const container = row.classList?.contains("message-in") || row.classList?.contains("message-out")
        ? row
        : row.querySelector?.(".message-in, .message-out");
      return {
        id: row.getAttribute?.("data-id") || container?.getAttribute?.("data-id") || null,
        direction: incoming ? "incoming" : outgoing ? "outgoing" : "unknown",
        text: container ? getTextFromContainer(container) : getTextFromContainer(row),
        className: row.className || "",
      };
    }),
  };
}

module.exports = {
  WHATSAPP_URL,
  listUnreadChats,
  openChatByTitle,
  getActiveChatMessagePayload,
  inspectActiveChatDom,
};
