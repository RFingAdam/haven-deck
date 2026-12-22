import { spawn, type ChildProcess } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Run the real kiosk server from a temp root (so no dist/ build is needed) against a stub backend.
let backend: Server;
let kiosk: ChildProcess;
let root: string;
let base: string;

function listen(server: Server): Promise<number> {
  return new Promise((done) => server.listen(0, "127.0.0.1", () => done((server.address() as AddressInfo).port)));
}

beforeAll(async () => {
  backend = createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => res.end(`${req.method} ${req.url} ${body}`));
  });
  const backendPort = await listen(backend);

  const probe = createServer();
  const port = await listen(probe);
  probe.close();

  root = mkdtempSync(join(tmpdir(), "haven-kiosk-"));
  mkdirSync(join(root, "server"));
  mkdirSync(join(root, "dist"));
  writeFileSync(join(root, "dist", "index.html"), "<!doctype html>");
  copyFileSync(resolve("server/kiosk-server.mjs"), join(root, "server", "kiosk-server.mjs"));

  kiosk = spawn(process.execPath, [join(root, "server", "kiosk-server.mjs")], {
    env: {
      ...process.env,
      HAVEN_DECK_BIND: "127.0.0.1",
      HAVEN_DECK_PORT: String(port),
      COMPANION_BASE: `http://127.0.0.1:${backendPort}`,
      DIRECTOR_BASE: `http://127.0.0.1:${backendPort}`,
    },
  });
  await new Promise<void>((done, fail) => {
    kiosk.stdout!.once("data", () => done());
    kiosk.once("exit", (code) => fail(new Error(`kiosk server exited ${code}`)));
  });
  base = `http://127.0.0.1:${port}`;
});

afterAll(() => {
  kiosk?.kill();
  backend?.close();
  if (root) rmSync(root, { recursive: true, force: true });
});

describe("kiosk server proxy", () => {
  it.each(["GET", "HEAD"])("forwards %s without a body", async (method) => {
    const res = await fetch(`${base}/companion/api/connections`, { method });
    expect(res.status).toBe(200);
    if (method === "GET") expect(await res.text()).toBe("GET /api/connections ");
  });

  it("still forwards a POST body", async () => {
    const res = await fetch(`${base}/director/play/tap`, { method: "POST", body: "x=1" });
    expect(await res.text()).toBe("POST /play/tap x=1");
  });
});
