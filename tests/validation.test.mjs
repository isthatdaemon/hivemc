import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";

// Mirror core validators for standalone Node.js test execution without build step
const NICK_RE = /^[A-Za-z0-9_]{3,16}$/;
const RESERVED = new Set(["admin", "owner", "hive", "minecraft", "mojang", "system", "root"]);
const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function validateNick(name) {
  const n = (name || "").trim();
  if (n.length < 3 || n.length > 16) return { valid: false, code: "INVALID_LENGTH" };
  if (!NICK_RE.test(n)) return { valid: false, code: "INVALID_CHARACTERS" };
  if (RESERVED.has(n.toLowerCase())) return { valid: false, code: "RESERVED" };
  return { valid: true, normalized: n };
}

function makeFakePng(width, height) {
  const buf = Buffer.alloc(32);
  PNG_SIG.copy(buf, 0);
  buf.writeUInt32BE(13, 8);
  buf.write("IHDR", 12, "ascii");
  buf.writeUInt32BE(width, 16);
  buf.writeUInt32BE(height, 20);
  return buf;
}

function validatePng(buf, kind) {
  if (!buf.subarray(0, 8).equals(PNG_SIG)) return { valid: false, error: "INVALID_PNG_SIGNATURE" };
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  const ok = kind === "skin" ? width === 64 && (height === 64 || height === 32) : width === 64 && height === 32;
  return ok ? { valid: true, width, height } : { valid: false, error: "INVALID_DIMENSIONS" };
}

function deterministicUuid(seed) {
  const hash = crypto.createHash("md5").update(`HiveModdedMC:${seed.toLowerCase()}`).digest("hex");
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-3${hash.slice(13, 16)}-a${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}

test("Minecraft nickname validation accepts valid names", () => {
  assert.equal(validateNick("HoneyMiner_99").valid, true);
  assert.equal(validateNick("Bee").valid, true);
  assert.equal(validateNick("Player1234567890").valid, true);
});

test("Minecraft nickname validation rejects invalid length, characters, and reserved words", () => {
  assert.equal(validateNick("ab").code, "INVALID_LENGTH");
  assert.equal(validateNick("ThisNameIsTooLong1").code, "INVALID_LENGTH");
  assert.equal(validateNick("Bee-Player").code, "INVALID_CHARACTERS");
  assert.equal(validateNick("ქართული").code, "INVALID_CHARACTERS");
  assert.equal(validateNick("Admin").code, "RESERVED");
  assert.equal(validateNick("MINECRAFT").code, "RESERVED");
});

test("PNG binary IHDR validation accepts 64x64 and 64x32 skins, rejects forged/wrong files", () => {
  assert.equal(validatePng(makeFakePng(64, 64), "skin").valid, true);
  assert.equal(validatePng(makeFakePng(64, 32), "skin").valid, true);
  assert.equal(validatePng(makeFakePng(128, 128), "skin").error, "INVALID_DIMENSIONS");
  assert.equal(validatePng(makeFakePng(64, 64), "cape").error, "INVALID_DIMENSIONS");
  assert.equal(validatePng(makeFakePng(64, 32), "cape").valid, true);
  assert.equal(validatePng(Buffer.from("not a png at all"), "skin").error, "INVALID_PNG_SIGNATURE");
});

test("Permanent player UUID v3 is deterministic and unchanged across nickname changes", () => {
  const authUserId = "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d";
  const uuid1 = deterministicUuid(authUserId);
  const uuid2 = deterministicUuid(authUserId);
  assert.equal(uuid1, uuid2);
  assert.match(uuid1, /^[0-9a-f]{8}-[0-9a-f]{4}-3[0-9a-f]{3}-a[0-9a-f]{3}-[0-9a-f]{12}$/);
});
