import assert from "node:assert/strict";
import test from "node:test";
import { readGuideBody } from "../src/app/api/guided-layout/guide-body.ts";

const endpoint = "http://localhost:3000/api/guided-layout";

function request(body, headers = { "content-type": "application/json" }) {
  return new Request(endpoint, { method: "POST", body, headers, duplex: "half" });
}

test("accepts a 256-byte JSON body and media type parameters", async () => {
  const body = JSON.stringify({ fieldId: "income", errorCode: "invalid_income", repeatCount: 2 });
  const result = await readGuideBody(request(body.padEnd(256), { "content-type": "application/json; charset=utf-8" }));
  assert.deepEqual(result, { ok: true, value: JSON.parse(body) });
});

test("rejects unsupported media and malformed JSON as client errors", async () => {
  assert.equal((await readGuideBody(request("{}", { "content-type": "text/plain" }))).status, 415);
  assert.equal((await readGuideBody(request("{"))).status, 400);
  assert.equal((await readGuideBody(request(new Uint8Array([0xff])))).status, 400);
});

test("rejects an oversized declared body", async () => {
  const result = await readGuideBody(request("{}", {
    "content-type": "application/json",
    "content-length": "257",
  }));
  assert.equal(result.status, 413);
});

test("counts streamed bytes and cancels an oversized body without reading subsequent chunks", async () => {
  const encoder = new TextEncoder();
  let chunksRead = 0;
  let cancelled = false;
  const body = new ReadableStream({
    pull(controller) {
      chunksRead++;
      controller.enqueue(encoder.encode(chunksRead === 1 ? " " : "é".repeat(128)));
    },
    cancel() { cancelled = true; },
  }, { highWaterMark: 0 });

  const result = await readGuideBody(request(body, {
    "content-type": "application/json",
    "content-length": "1",
  }));
  assert.equal(result.status, 413);
  assert.equal(chunksRead, 2);
  assert.equal(cancelled, true);
});

test("rejects missing and empty JSON bodies", async () => {
  assert.equal((await readGuideBody(request(null))).status, 400);
  assert.equal((await readGuideBody(request(""))).status, 400);
});

test("accepts valid UTF-8 split across stream chunks", async () => {
  const expected = { label: "é" };
  const bytes = new TextEncoder().encode(JSON.stringify(expected));
  const split = bytes.indexOf(0xc3) + 1;
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(bytes.subarray(0, split));
      controller.enqueue(bytes.subarray(split));
      controller.close();
    },
  });
  assert.deepEqual(await readGuideBody(request(body)), { ok: true, value: expected });
});

test("enforces the byte boundary without a content-length header", async () => {
  const encoder = new TextEncoder();
  const json = JSON.stringify({ label: "é" });
  const padding = 256 - encoder.encode(json).byteLength;
  for (const extra of [0, 1]) {
    const bytes = encoder.encode(json + " ".repeat(padding + extra));
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(bytes.subarray(0, 128));
        controller.enqueue(bytes.subarray(128));
        controller.close();
      },
    });
    const result = await readGuideBody(request(stream));
    if (extra === 0) {
      assert.deepEqual(result, { ok: true, value: { label: "é" } });
    } else {
      assert.equal(result.status, 413);
    }
  }
});

test("returns a client error when the request stream fails", async () => {
  const body = new ReadableStream({
    pull(controller) {
      controller.error(new Error("interrupted stream"));
    },
  });
  assert.deepEqual(await readGuideBody(request(body)), {
    ok: false,
    status: 400,
    message: "Unable to read request body",
  });
  assert.equal(body.locked, false);
});

test("rejects invalid headers before consuming request body bytes", async () => {
  for (const [headers, status] of [
    [{ "content-type": "text/plain" }, 415],
    [{ "content-type": "application/json", "content-length": "257" }, 413],
  ]) {
    let reads = 0;
    const body = new ReadableStream({
      pull(controller) {
        reads++;
        controller.close();
      },
    }, { highWaterMark: 0 });
    assert.equal((await readGuideBody(request(body, headers))).status, status);
    assert.equal(reads, 0);
    assert.equal(body.locked, false);
    await body.cancel();
  }
});

test("releases the request reader after parsing succeeds or fails", async () => {
  for (const [json, expected] of [
    ['{"label":"ok"}', { ok: true, value: { label: "ok" } }],
    ['{"label":', { ok: false, status: 400, message: "Invalid JSON" }],
  ]) {
    const req = request(json);
    assert.deepEqual(await readGuideBody(req), expected);
    assert.equal(req.body.locked, false);
  }
});
