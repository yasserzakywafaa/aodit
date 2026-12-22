import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";

import { pinnedFetch, publicOnlyLookup } from "../pinnedFetch";

const servers: http.Server[] = [];
afterEach(() => servers.splice(0).forEach((s) => s.close()));

const fakeLookup = (answers: Array<{ address: string; family: number }>) =>
  ((_host: string, _opts: unknown, cb: (e: null, a: unknown) => void) => cb(null, answers)) as never;

const lookupResult = (answers: Array<{ address: string; family: number }>) =>
  new Promise<{ error: Error | null; address: unknown }>((resolve) =>
    publicOnlyLookup("rebind.example", {}, (error, address) => resolve({ error, address }), fakeLookup(answers)),
  );

describe("pinnedFetch", () => {
  it("refuses a connection whose DNS answer is a metadata or private address", async () => {
    expect((await lookupResult([{ address: "169.254.169.254", family: 4 }])).error).toBeTruthy();
    expect((await lookupResult([{ address: "93.184.215.14", family: 4 }, { address: "10.0.0.1", family: 4 }])).error).toBeTruthy();
  });

  it("connects to a public answer", async () => {
    const result = await lookupResult([{ address: "93.184.215.14", family: 4 }]);
    expect(result.error).toBeNull();
    expect(result.address).toBe("93.184.215.14");
  });

  it("blocks loopback unless private addresses are allowed (on-prem)", async () => {
    const server = http.createServer((_req, res) => res.end("ok"));
    servers.push(server);
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    const url = `http://localhost:${(server.address() as AddressInfo).port}/`;
    await expect(pinnedFetch(url)).rejects.toThrow();
    const allowed = await pinnedFetch(url, {}, { allowPrivate: true });
    expect(await allowed.text()).toBe("ok");
  });
});
