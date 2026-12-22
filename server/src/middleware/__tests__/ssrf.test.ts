import { describe, expect, it } from "vitest";
import { assertPublicHttpUrl, isPrivateIp, UnsafeUrlError } from "@yasserzakywafaa/server-core";

describe("SSRF guard", () => {
  it.each(["127.0.0.1", "10.0.0.1", "172.16.5.4", "192.168.0.1", "169.254.169.254", "100.64.1.1", "0.0.0.0", "::1", "fe80::1", "fd00::1", "::ffff:10.0.0.1"])(
    "blocks %s",
    (ip) => expect(isPrivateIp(ip)).toBe(true),
  );

  it("rejects non-http schemes, internal hosts and private DNS answers", async () => {
    for (const url of ["file:///etc/passwd", "ftp://example.com", "http://localhost/", "http://metadata.google.internal/", "http://169.254.169.254/latest/meta-data/", "http://[::1]:8080/"]) {
      await expect(assertPublicHttpUrl(url)).rejects.toBeInstanceOf(UnsafeUrlError);
    }
    await expect(assertPublicHttpUrl("https://agent.example.com", { resolve: async () => ["10.1.1.1"] })).rejects.toBeInstanceOf(UnsafeUrlError);
  });

  it("accepts public URLs", async () => {
    await expect(assertPublicHttpUrl("https://agent.example.com/chat", { resolve: async () => ["93.184.216.34"] })).resolves.toBeTruthy();
  });
});
