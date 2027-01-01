import assert from "node:assert/strict";
import { describe, it } from "node:test";

const base = process.env.TEST_BASE_URL ?? "http://localhost:3000";

async function post(path: string, body: unknown) {
  const response = await fetch(`${base}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const payload = await response.json();
  return { status: response.status, payload };
}

describe("public consent API contract", () => {
  it("returns only hospital name or null", async () => {
    const unknown = await post("/api/consent/hospital", { nic: "111111111V" });
    assert.equal(unknown.status, 200);
    assert.deepEqual(Object.keys(unknown.payload).sort(), ["hospital"]);
    assert.equal(unknown.payload.hospital, null);

    const invalid = await post("/api/consent/hospital", { nic: "not-a-nic" });
    assert.equal(invalid.status, 200);
    assert.deepEqual(invalid.payload, { hospital: null });
  });

  it("returns only prefill fields", async () => {
    const result = await post("/api/consent/prefill", { nic: "111111111V" });
    assert.equal(result.status, 200);
    assert.deepEqual(Object.keys(result.payload).sort(), ["hospital", "name", "phone"]);
    assert.equal(result.payload.name, null);
    assert.equal(result.payload.phone, null);
    assert.equal(result.payload.hospital, null);
  });

  it("rejects unsigned doctor encounter writes", async () => {
    const result = await post("/api/encounters", {
      nic: "111111111V",
      name: "Test Patient",
      phone: "0710000000",
      eye: "RIGHT",
      hospital: "Durdans Hospital",
      lensPower: "21.00",
      notes: "Check",
    });
    assert.equal(result.status, 401);
  });
});
