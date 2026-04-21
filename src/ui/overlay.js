function buildOverlayScript() {
  return `
    (() => {
      const existing = document.getElementById("wa-assistant-overlay");
      if (existing) {
        existing.remove();
      }

      const existingStyle = document.getElementById("wa-assistant-overlay-style");
      if (existingStyle) {
        existingStyle.remove();
      }

      const state = {
        activeChatId: null,
      };

      const container = document.createElement("div");
      container.id = "wa-assistant-overlay";
      container.innerHTML = \`
        <div class="wa-assistant-card">
          <div class="wa-assistant-header">
            <div>
              <strong>AI Assistant</strong>
              <div id="wa-assistant-status">Connecting...</div>
            </div>
            <button id="wa-assistant-refresh" type="button">Refresh</button>
          </div>
          <div class="wa-assistant-body">
            <label>Mode</label>
            <select id="wa-assistant-mode">
              <option value="suggest">Suggest</option>
              <option value="auto">Auto</option>
            </select>
            <label>Incoming</label>
            <div id="wa-assistant-incoming" class="wa-assistant-box">No pending messages</div>
            <label>Suggested Reply</label>
            <div id="wa-assistant-options" class="wa-assistant-options"></div>
            <textarea id="wa-assistant-reply" rows="4" placeholder="AI suggestion will appear here"></textarea>
            <div class="wa-assistant-meta">
              <span id="wa-assistant-confidence">Confidence: --</span>
              <span id="wa-assistant-chat">Chat: --</span>
            </div>
            <div class="wa-assistant-actions">
              <button id="wa-assistant-send" type="button">Send</button>
              <button id="wa-assistant-ignore" type="button">Ignore</button>
            </div>
          </div>
        </div>
      \`;

      const style = document.createElement("style");
      style.id = "wa-assistant-overlay-style";
      style.textContent = \`
        #wa-assistant-overlay {
          position: fixed;
          top: 24px;
          right: 24px;
          z-index: 999999;
          width: 320px;
          font-family: "Segoe UI", sans-serif;
        }

        .wa-assistant-card {
          background: rgba(12, 20, 28, 0.94);
          color: #f5f7fa;
          border: 1px solid rgba(255, 255, 255, 0.1);
          border-radius: 18px;
          box-shadow: 0 18px 40px rgba(0, 0, 0, 0.35);
          overflow: hidden;
          backdrop-filter: blur(12px);
        }

        .wa-assistant-header, .wa-assistant-body {
          padding: 14px;
        }

        .wa-assistant-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        }

        .wa-assistant-header strong {
          font-size: 16px;
        }

        .wa-assistant-body {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .wa-assistant-body label {
          font-size: 12px;
          opacity: 0.8;
        }

        .wa-assistant-box,
        #wa-assistant-reply,
        #wa-assistant-mode {
          width: 100%;
          border-radius: 12px;
          border: 1px solid rgba(255, 255, 255, 0.1);
          background: rgba(255, 255, 255, 0.06);
          color: inherit;
          padding: 10px 12px;
          box-sizing: border-box;
        }

        .wa-assistant-box {
          min-height: 72px;
          white-space: pre-wrap;
        }

        #wa-assistant-reply {
          resize: vertical;
          min-height: 92px;
        }

        .wa-assistant-meta {
          display: flex;
          justify-content: space-between;
          gap: 8px;
          font-size: 12px;
          opacity: 0.85;
        }

        .wa-assistant-actions {
          display: flex;
          gap: 10px;
        }

        .wa-assistant-options {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
        }

        .wa-assistant-option {
          border: 1px solid rgba(255, 255, 255, 0.12);
          background: rgba(255, 255, 255, 0.06);
          color: inherit;
          border-radius: 999px;
          padding: 8px 12px;
          font-size: 12px;
          cursor: pointer;
        }

        .wa-assistant-option.active {
          border-color: rgba(37, 211, 102, 0.6);
          background: rgba(37, 211, 102, 0.16);
        }

        .wa-assistant-actions button,
        #wa-assistant-refresh {
          border: 0;
          border-radius: 999px;
          padding: 10px 14px;
          cursor: pointer;
          background: #25d366;
          color: #05240f;
          font-weight: 600;
        }

        #wa-assistant-ignore,
        #wa-assistant-refresh {
          background: rgba(255, 255, 255, 0.14);
          color: #f5f7fa;
        }
      \`;

      document.documentElement.appendChild(style);
      document.body.appendChild(container);

      function bridge(name) {
        const fn = window[name];
        if (typeof fn !== "function") {
          throw new Error(name + " bridge unavailable");
        }
        return fn;
      }

      async function readStatus() {
        return bridge("__waAssistantReadStatus")();
      }

      async function readPending() {
        return bridge("__waAssistantReadPending")();
      }

      async function refresh() {
        try {
          const [status, pending] = await Promise.all([readStatus(), readPending()]);
          const current = pending.items[0] || null;
          state.activeChatId = current ? current.chatId : null;
          document.getElementById("wa-assistant-status").textContent = status.assistant && status.assistant.detail
            ? status.assistant.detail
            : status.whatsapp.ready
              ? "Watching messages"
              : "Waiting for WhatsApp";
          document.getElementById("wa-assistant-mode").value = status.settings.mode;
          document.getElementById("wa-assistant-incoming").textContent = current ? current.incomingText : "No pending messages";
          document.getElementById("wa-assistant-reply").value = current ? current.suggestedReply : "";
          const optionsRoot = document.getElementById("wa-assistant-options");
          optionsRoot.innerHTML = "";
          if (current && Array.isArray(current.suggestions)) {
            for (const option of current.suggestions) {
              const button = document.createElement("button");
              button.type = "button";
              button.className = "wa-assistant-option" + (option.id === current.selectedSuggestionId ? " active" : "");
              button.textContent = option.text;
              button.addEventListener("click", async () => {
                await bridge("__waAssistantSelectSuggestion")({
                  chatId: current.chatId,
                  suggestionId: option.id,
                });
                refresh();
              });
              optionsRoot.appendChild(button);
            }
          }
          document.getElementById("wa-assistant-confidence").textContent = current
            ? "Confidence: " + Math.round(current.confidence * 100) + "%"
            : "Confidence: --";
          document.getElementById("wa-assistant-chat").textContent = current
            ? "Chat: " + current.sender
            : "Chat: --";
        } catch (error) {
          document.getElementById("wa-assistant-status").textContent = "Bridge offline";
        }
      }

      document.getElementById("wa-assistant-refresh").addEventListener("click", refresh);
      document.getElementById("wa-assistant-mode").addEventListener("change", async (event) => {
        await bridge("__waAssistantSetMode")(event.target.value);
        refresh();
      });

      document.getElementById("wa-assistant-send").addEventListener("click", async () => {
        if (!state.activeChatId) {
          return;
        }

        document.getElementById("wa-assistant-status").textContent = "Sending reply...";
        await bridge("__waAssistantSend")({
          chatId: state.activeChatId,
          text: document.getElementById("wa-assistant-reply").value,
        });
        refresh();
      });

      document.getElementById("wa-assistant-ignore").addEventListener("click", async () => {
        if (!state.activeChatId) {
          return;
        }

        await bridge("__waAssistantIgnore")({
          chatId: state.activeChatId,
          reason: "ignored-from-overlay",
        });
        refresh();
      });

      refresh();
      setInterval(refresh, 1500);
      window.__WA_ASSISTANT_OVERLAY__ = true;
    })();
  `;
}

module.exports = { buildOverlayScript };
