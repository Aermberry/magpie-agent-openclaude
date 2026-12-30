/**
 * OpenClaude (@twigpine/openclaude) as a magpie agent plugin.
 *
 * Runs under magpie's moejs engine: standard ES module JavaScript only —
 * no imports, no Node API, no fetch, no timers.
 *
 * OpenClaude keeps its config in ~/.openclaude/settings.json (JSON). When it
 * runs on one of magpie's models, connect() returns the settings-file patches
 * that point it at the gateway over its native Anthropic Messages protocol.
 * own() lists the models it is already on by itself.
 */

const ICON =
  "data:image/svg+xml;base64," +
  "PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA2NCA2NCI+PHJlY3QgeD0iMiIgeT0iMiIgd2lkdGg9IjYwIiBoZWlnaHQ9IjYwIiByeD0iMTYiIGZpbGw9IiNEOTc3NTciLz48cGF0aCBkPSJNMzIgMTV2MzRNMTUgMzJoMzRNMjAuNSAyMC41bDIzIDIzTTQzLjUgMjAuNWwtMjMgMjMiIHN0cm9rZT0iI0ZGRjdGNCIgc3Ryb2tlLXdpZHRoPSI2IiBzdHJva2UtbGluZWNhcD0icm91bmQiLz48L3N2Zz4K";

export const agent = {
  id: "openclaude",
  name: "OpenClaude",
  icon: ICON,
  bin: "openclaude",
  dir: "~/.openclaude",
  config: "~/.openclaude/settings.json",
  format: "json",
  model: "env.ANTHROPIC_MODEL",
  prefix: "",
  ua: ["openclaude"],
  effort: true,
  website: "https://github.com/Twigpine/openclaude",
  library: {
    instructions: "~/.openclaude/CLAUDE.md",
    mcp: "~/.openclaude.json",
    mcpFormat: "claude",
    skills: "~/.openclaude/skills",
  },
};

function str(value) {
  return typeof value === "string" ? value.trim() : "";
}

// The gateway address without a trailing slash or a /v1 path: openclaude's
// Anthropic client appends /v1 itself. gateway.url wins, gateway.v1 is the
// fallback magpie hands out.
function baseUrl(gateway) {
  let url = str(gateway && gateway.url) || str(gateway && gateway.v1);
  if (!url) return "";
  while (url.endsWith("/")) url = url.slice(0, -1);
  if (url.endsWith("/v1")) url = url.slice(0, -3);
  return url;
}

export function connect(input) {
  const gateway = (input && input.gateway) || {};
  const model = (input && input.model) || {};
  const out = {};

  const url = baseUrl(gateway);
  if (url) out["env.ANTHROPIC_BASE_URL"] = url;

  const key = str(gateway.key);
  if (key) out["env.ANTHROPIC_AUTH_TOKEN"] = key;

  // Native Anthropic Messages protocol. Never "1": that is the OpenAI shim.
  out["env.OPENCLAUDE_USE_OPENAI"] = "0";
  // Quiet telemetry only; openclaude update keeps working.
  out["env.DISABLE_TELEMETRY"] = "1";
  out["env.OPENCLAUDE_DISABLE_NONESSENTIAL_TRAFFIC"] = "1";

  const modelId = str(model.id);
  if (modelId) {
    out.model = modelId;
    out["env.ANTHROPIC_DEFAULT_OPUS_MODEL"] = modelId;
    out["env.ANTHROPIC_DEFAULT_SONNET_MODEL"] = modelId;
    out["env.ANTHROPIC_DEFAULT_HAIKU_MODEL"] = modelId;
    out["env.ANTHROPIC_SMALL_FAST_MODEL"] = modelId;
    out["env.OPENCLAUDE_SUBAGENT_MODEL"] = modelId;
    out["env.TWIGPINE_CUSTOM_MODEL_OPTION"] = modelId;

    const modelName = str(model.name);
    if (modelName) {
      out["env.TWIGPINE_CUSTOM_MODEL_OPTION_NAME"] = modelName;
      out["env.TWIGPINE_CUSTOM_MODEL_OPTION_DESCRIPTION"] = "via magpie";
    }
  }
  return out;
}

// The agent's own models, for the row's picker when it is not on magpie.
// OpenClaude has no machine-readable model list of its own; the model id it
// is on is in env.ANTHROPIC_MODEL, and the vendor is guessed from the id.
export function own(input) {
  const config = (input && input.config) || {};
  const env = (config && config.env) || {};
  const modelId = str(env.ANTHROPIC_MODEL) || str(config.model);
  if (!modelId) return [];
  const m = modelId.toLowerCase();
  let vendor = "Custom";
  if (m.indexOf("claude") >= 0 || m.indexOf("sonnet") >= 0 || m.indexOf("opus") >= 0 || m.indexOf("haiku") >= 0) {
    vendor = "Anthropic";
  } else if (m.indexOf("gpt") >= 0 || m.indexOf("o1") >= 0 || m.indexOf("o3") >= 0) {
    vendor = "OpenAI";
  } else if (m.indexOf("gemini") >= 0) {
    vendor = "Google";
  }
  return [{ value: modelId, model: modelId, direct: vendor }];
}
