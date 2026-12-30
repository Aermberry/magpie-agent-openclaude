import { describe, expect, test } from "bun:test";
import { agent, connect, own } from "./openclaude.agent.js";

const GATEWAY = {
  url: "http://127.0.0.1:3000/v1/",
  key: "sk-magpie-test-key",
};

const MODEL = { id: "zai/glm-5.3-flash", name: "GLM-5.3 Flash" };

describe("agent descriptor", () => {
  test("contract fields", () => {
    expect(agent.id).toBe("openclaude");
    expect(agent.bin).toBe("openclaude");
    expect(agent.config).toBe("~/.openclaude/settings.json");
    expect(agent.format).toBe("json");
    expect(agent.model).toBe("env.ANTHROPIC_MODEL");
    expect(agent.prefix).toBe("");
    expect(agent.effort).toBe(true);
    expect(agent.library.mcpFormat).toBe("claude");
  });

  test("icon is a data URI under 4KB", () => {
    expect(agent.icon.startsWith("data:image/svg+xml;base64,")).toBe(true);
    expect(agent.icon.length).toBeLessThan(4096);
  });
});

describe("connect", () => {
  test("gateway url is stripped of trailing slash and /v1", () => {
    const out = connect({ gateway: GATEWAY, model: MODEL });
    expect(out["env.ANTHROPIC_BASE_URL"]).toBe("http://127.0.0.1:3000");
  });

  test("falls back to gateway.v1", () => {
    const out = connect({ gateway: { v1: "http://gw:8000/v1", key: "k" }, model: MODEL });
    expect(out["env.ANTHROPIC_BASE_URL"]).toBe("http://gw:8000");
    expect(out["env.ANTHROPIC_AUTH_TOKEN"]).toBe("k");
  });

  test("auth token and protocol choice", () => {
    const out = connect({ gateway: GATEWAY, model: MODEL });
    expect(out["env.ANTHROPIC_AUTH_TOKEN"]).toBe(GATEWAY.key);
    expect(out["env.OPENCLAUDE_USE_OPENAI"]).toBe("0");
    expect(out["env.DISABLE_TELEMETRY"]).toBe("1");
  });

  test("model is mapped to every openclaude model slot", () => {
    const out = connect({ gateway: GATEWAY, model: MODEL });
    const id = MODEL.id;
    expect(out.model).toBe(id);
    for (const k of [
      "env.ANTHROPIC_DEFAULT_OPUS_MODEL",
      "env.ANTHROPIC_DEFAULT_SONNET_MODEL",
      "env.ANTHROPIC_DEFAULT_HAIKU_MODEL",
      "env.ANTHROPIC_SMALL_FAST_MODEL",
      "env.OPENCLAUDE_SUBAGENT_MODEL",
      "env.TWIGPINE_CUSTOM_MODEL_OPTION",
    ]) {
      expect(out[k]).toBe(id);
    }
    expect(out["env.TWIGPINE_CUSTOM_MODEL_OPTION_NAME"]).toBe(MODEL.name);
    expect(out["env.TWIGPINE_CUSTOM_MODEL_OPTION_DESCRIPTION"]).toBe("via magpie");
  });

  test("no model id means no model keys", () => {
    const out = connect({ gateway: GATEWAY, model: {} });
    expect(out.model).toBeUndefined();
    expect(out["env.TWIGPINE_CUSTOM_MODEL_OPTION"]).toBeUndefined();
    expect(out["env.ANTHROPIC_BASE_URL"]).toBeTruthy();
  });
});

describe("own", () => {
  test("reads the model the agent is on by itself", () => {
    const rows = own({ config: { env: { ANTHROPIC_MODEL: "claude-sonnet-4-5" } } });
    expect(rows).toEqual([{ value: "claude-sonnet-4-5", model: "claude-sonnet-4-5", direct: "Anthropic" }]);
  });

  test("vendor guesses", () => {
    const g = own({ config: { env: { ANTHROPIC_MODEL: "gemini-3-pro" } } })[0].direct;
    const o = own({ config: { env: { ANTHROPIC_MODEL: "gpt-5.2" } } })[0].direct;
    const c = own({ config: { env: { ANTHROPIC_MODEL: "qwen3-max" } } })[0].direct;
    expect(g).toBe("Google");
    expect(o).toBe("OpenAI");
    expect(c).toBe("Custom");
  });

  test("no model configured means an empty row", () => {
    expect(own({ config: {} })).toEqual([]);
  });
});
