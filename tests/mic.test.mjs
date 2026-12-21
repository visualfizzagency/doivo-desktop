import { test } from "node:test";
import assert from "node:assert";
import { transcribe, STT_LANGUAGE } from "../src/lib/mic.js";

test("STT pins language=bn for Bangla/Banglish commands", async () => {
  assert.equal(STT_LANGUAGE, "bn");
  let seen = null;
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url, opts) => {
    seen = { url, fd: opts.body };
    return { ok: true, json: async () => ({ text: "ইলাস্ট্রেটর খোলো" }) };
  };
  try {
    const blob = new Blob([new Uint8Array(2048)], { type: "audio/webm" });
    const text = await transcribe(blob, "https://gateway.example/");
    assert.equal(text, "ইলাস্ট্রেটর খোলো");
    assert.equal(seen.url, "https://gateway.example/v1/audio/transcriptions");
    assert.equal(seen.fd.get("language"), "bn");
    assert.match(seen.fd.get("prompt"), /Illustrator kholo/);
    assert.ok(seen.fd.get("file"));
  } finally {
    globalThis.fetch = origFetch;
  }
});
