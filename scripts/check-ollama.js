require("dotenv").config();

async function main() {
  const baseUrl = process.env.OLLAMA_BASE_URL || "http://127.0.0.1:11434";
  const model = process.env.OLLAMA_MODEL || "phi3:latest";
  const response = await fetch(`${baseUrl}/api/tags`);

  if (!response.ok) {
    throw new Error(`Ollama health check failed with status ${response.status}`);
  }

  const payload = await response.json();
  const models = (payload.models || []).map((entry) => entry.name);

  console.log(`Ollama reachable at ${baseUrl}`);
  console.log(`Configured model: ${model}`);
  console.log(`Available models: ${models.join(", ")}`);

  if (!models.includes(model)) {
    process.exitCode = 2;
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
