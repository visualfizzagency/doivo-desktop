import assert from "node:assert";
import { BYOK_PRESETS, resolveByok, maskKey } from "../src/lib/byok.js";

let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log("ok -", m); };

ok(BYOK_PRESETS.openrouter.baseUrl.includes("openrouter.ai"), "openrouter preset");
ok(BYOK_PRESETS.groq.baseUrl.includes("groq.com"), "groq preset");
ok(BYOK_PRESETS.gemini.baseUrl.includes("generativelanguage.googleapis.com"), "gemini preset");
ok(resolveByok({}) === null, "no key -> pool only");
ok(resolveByok({ byokApiKey: "k", byokBaseUrl: "http://evil.example/v1", byokModel: "m" }) === null,
  "plain http refused (key safety)");
const r = resolveByok({ byokApiKey: "sk-test123456", byokBaseUrl: "https://api.groq.com/openai/v1/", byokModel: "llama-3.3-70b-versatile" });
ok(r.url === "https://api.groq.com/openai/v1/chat/completions", "chat completions url built");
ok(r.headers.Authorization === "Bearer sk-test123456", "bearer header");
ok(resolveByok({ byokApiKey: "k", byokBaseUrl: "http://localhost:11434/v1", byokModel: "llama3" }) !== null,
  "localhost allowed (Ollama)");
ok(maskKey("sk-1234567890abcd") === "sk-1••••abcd", "key masked");
console.log(`\n${n} passed`);
