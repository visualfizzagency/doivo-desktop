import { test } from "node:test";
import assert from "node:assert";
import { parseVoiceAction } from "../src/lib/actions.js";

const cmds = (q) => parseVoiceAction(q)?.steps.map((s) => s.cmd + ":" + JSON.stringify(s.args));

test("open apps/sites Bangla Banglish English", () => {
  assert.match(cmds("Illustrator kholo")[0], /illustrator/);
  assert.match(cmds("Illustrator open koro")[0], /illustrator/);
  assert.match(cmds("ইলাস্ট্রেটর খোলো")[0], /illustrator/);
  assert.match(cmds("Facebook kholo")[0], /facebook\.com/);
  assert.match(cmds("Facebook-e jao")[0], /facebook\.com/);
  assert.match(cmds("ফেসবুকে যাও")[0], /facebook\.com/);
  assert.match(cmds("Facebook tab e jao")[0], /facebook\.com/);
  assert.match(cmds("Photoshop chalu koro")[0], /photoshop/);
});
test("tabs windows mouse keys", () => {
  assert.match(cmds("porer tab")[0], /ctrl\+tab/);
  assert.match(cmds("ager tab")[0], /ctrl\+shift\+tab/);
  assert.match(cmds("click koro")[0], /input_click_current/);
  assert.match(cmds("double click")[0], /"double":true/);
  assert.match(cmds("mouse majhkhane nao")[0], /input_move_center/);
  assert.match(cmds("scroll niche")[0], /-5/);
  assert.match(cmds("enter dao")[0], /enter/);
  assert.match(cmds("save koro")[0], /ctrl\+s/);
});
test("comment + type + search", () => {
  const c = parseVoiceAction("comment likho khub sundor hoyeche");
  assert.equal(c.steps[0].args.combo, "c");
  assert.equal(c.steps.at(-1).args.text, "khub sundor hoyeche");
  assert.equal(parseVoiceAction("likho hello world").steps[0].args.text, "hello world");
  assert.match(cmds("search koro doivo ai")[0], /google\.com\/search/);
  assert.match(cmds("website kholo doivoai.com")[0], /https:\/\/doivoai\.com/);
});
test("non-actions fall through to chat, focus-hide set", () => {
  assert.equal(parseVoiceAction("ajke weather kemon"), null);
  assert.equal(parseVoiceAction("ekta golpo likho"), null);
  assert.equal(parseVoiceAction("Illustrator kholo").hideFirst, true);
});
