import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../app/auth-gate.tsx", import.meta.url), "utf8");
const firebaseSource = await readFile(new URL("../lib/firebase.ts", import.meta.url), "utf8");

test("verified login resolves the account immediately", () => {
  assert.match(source, /signInWithEmailAndPassword/);
  assert.match(source, /await openVerifiedAccount\(result\.user\)/);
  assert.match(source, /await user\.getIdToken\(true\)/);
  assert.match(source, /setSession\(profile\)/);
});

test("verification email returns users to the application", () => {
  assert.match(source, /url: window\.location\.origin/);
  assert.match(source, /Doğruladım, panele geç/);
  assert.doesNotMatch(source, /window\.location\.reload\(\)/);
});

test("owner login is not blocked by a profile write", () => {
  assert.match(source, /setDoc\(profileRef,[\s\S]*?\.catch\(\(\) => undefined\)/);
});

test("an unchanged employee profile is not rewritten on every login", () => {
  assert.match(source, /const needsSync = !profile\.exists\(\)/);
  assert.match(source, /if \(needsSync\) \{/);
});

test("Firestore ignores optional undefined fields in client payloads", () => {
  assert.match(firebaseSource, /ignoreUndefinedProperties: true/);
});
