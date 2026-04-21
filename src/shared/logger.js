function createLogger(scope) {
  function log(level, message, meta) {
    const prefix = `[${new Date().toISOString()}] [${scope}] [${level}]`;
    if (meta !== undefined) {
      console.log(prefix, message, meta);
      return;
    }

    console.log(prefix, message);
  }

  return {
    info: (message, meta) => log("info", message, meta),
    warn: (message, meta) => log("warn", message, meta),
    error: (message, meta) => log("error", message, meta),
  };
}

module.exports = { createLogger };
