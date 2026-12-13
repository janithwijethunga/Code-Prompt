import { describe, expect, it } from "vitest";
import { createSessionToken, safeNextPath, verifySessionToken } from "@/lib/session";

describe("session tokens", () => {
  it("accepts a token signed with the same password", async () => {
    const token = await createSessionToken("hunter2");
    expect(await verifySessionToken(token, "hunter2")).toBe(true);
  });

  it("rejects a token after the password changes", async () => {
    const token = await createSessionToken("hunter2");
    expect(await verifySessionToken(token, "new-password")).toBe(false);
  });

  it("rejects expired, tampered and malformed tokens", async () => {
    const old = await createSessionToken("pw", Date.now() - 1000 * 60 * 60 * 24 * 30);
    expect(await verifySessionToken(old, "pw")).toBe(false);

    const token = await createSessionToken("pw");
    const [, nonce, sig] = token.split(".");
    const extended = `${Date.now() + 1e12}.${nonce}.${sig}`;
    expect(await verifySessionToken(extended, "pw")).toBe(false);

    expect(await verifySessionToken(undefined, "pw")).toBe(false);
    expect(await verifySessionToken("", "pw")).toBe(false);
    expect(await verifySessionToken("a.b", "pw")).toBe(false);
  });
});

describe("safeNextPath", () => {
  it("keeps same-site paths", () => {
    expect(safeNextPath("/")).toBe("/");
    expect(safeNextPath("/?tab=1")).toBe("/?tab=1");
  });

  it("refuses other sites and odd values", () => {
    for (const bad of ["https://evil.com", "//evil.com", "/\\evil.com", "evil", "/login", "/api/publish", null, 5]) {
      expect(safeNextPath(bad)).toBe("/");
    }
  });
});
