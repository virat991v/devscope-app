import test from "node:test";
import assert from "node:assert/strict";
import { hashPassword, verifyPassword, randomToken, sha256Hex, signState, verifyState } from "../src/crypto.ts";

test("password hash/verify", async () => {
  const h = await hashPassword("correct horse battery");
  assert.match(h, /^pbkdf2-sha256\$210000\$/);
  assert.equal(await verifyPassword("correct horse battery", h), true);
  assert.equal(await verifyPassword("wrong password", h), false);
  assert.equal(await verifyPassword("x", null), false);
  assert.notEqual(await hashPassword("correct horse battery"), h); // salted
});
test("token hashing", async () => {
  const t = randomToken(32);
  assert.ok(t.length >= 40);
  assert.match(await sha256Hex(t), /^[0-9a-f]{64}$/);
  assert.notEqual(await sha256Hex(t), t);
});
test("signed state", async () => {
  const s = await signState({ provider: "google", exp: 1 }, "test-secret");
  assert.deepEqual(await verifyState(s, "test-secret"), { provider: "google", exp: 1 });
  assert.equal(await verifyState(s, "other"), null);
  assert.equal(await verifyState(s + "x", "test-secret"), null);
});
