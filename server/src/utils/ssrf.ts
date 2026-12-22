/* Same as assertPublicHttpUrl in @yasserzakywafaa/server-core 0.19.0; switch to the package import once published. */
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

/**
 * SSRF guard for server-side fetches of user-supplied URLs.
 * Allows only http(s) to public addresses: blocks loopback, private,
 * link-local (incl. cloud metadata 169.254.169.254), CGNAT, multicast,
 * reserved and IPv6 unique-local / link-local / mapped forms.
 */

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "metadata",
  "metadata.google.internal",
  "metadata.goog",
  "instance-data",
  "instance-data.ec2.internal",
]);

const ipv4ToInt = (ip: string): number =>
  ip.split(".").reduce((acc, part) => (acc << 8) + Number(part), 0) >>> 0;

const IPV4_BLOCKED: Array<[string, number]> = [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
];

export const isPrivateIPv4 = (ip: string): boolean => {
  const value = ipv4ToInt(ip);
  return IPV4_BLOCKED.some(([base, bits]) => {
    const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
    return (value & mask) === (ipv4ToInt(base) & mask);
  });
};

const expandIPv6 = (ip: string): number[] | null => {
  let address = ip.split("%")[0]!.toLowerCase();
  // Embedded IPv4 tail (e.g. ::ffff:1.2.3.4).
  const v4 = address.match(/(\d+\.\d+\.\d+\.\d+)$/);
  if (v4) {
    const n = ipv4ToInt(v4[1]!);
    address = address.replace(v4[1]!, `${(n >>> 16).toString(16)}:${(n & 0xffff).toString(16)}`);
  }
  const [head, tail] = address.split("::");
  const headParts = head ? head.split(":") : [];
  const tailParts = tail !== undefined && tail !== "" ? tail.split(":") : [];
  const missing = address.includes("::") ? 8 - headParts.length - tailParts.length : 0;
  const parts = [...headParts, ...Array(missing).fill("0"), ...tailParts];
  if (parts.length !== 8) return null;
  return parts.map((p) => parseInt(p || "0", 16));
};

export const isPrivateIPv6 = (ip: string): boolean => {
  const g = expandIPv6(ip);
  if (!g) return true;
  const allZeroUpTo = (n: number) => g.slice(0, n).every((x) => x === 0);
  if (allZeroUpTo(8)) return true; // ::
  if (allZeroUpTo(7) && g[7] === 1) return true; // ::1
  // IPv4-mapped ::ffff:a.b.c.d and IPv4-compatible ::a.b.c.d → check the IPv4.
  if (allZeroUpTo(5) && (g[5] === 0xffff || g[5] === 0)) {
    const v4 = `${g[6]! >> 8}.${g[6]! & 255}.${g[7]! >> 8}.${g[7]! & 255}`;
    return isPrivateIPv4(v4);
  }
  if (g[0] === 0x64 && g[1] === 0xff9b) return true; // NAT64 64:ff9b::/96
  if ((g[0]! & 0xfe00) === 0xfc00) return true; // fc00::/7 unique local
  if ((g[0]! & 0xffc0) === 0xfe80) return true; // fe80::/10 link-local
  if ((g[0]! & 0xffc0) === 0xfec0) return true; // fec0::/10 site-local (deprecated)
  if ((g[0]! & 0xff00) === 0xff00) return true; // ff00::/8 multicast
  if (g[0] === 0x2001 && g[1] === 0x0db8) return true; // documentation
  return false;
};

export const isPrivateIp = (ip: string): boolean => {
  const family = isIP(ip);
  if (family === 4) return isPrivateIPv4(ip);
  if (family === 6) return isPrivateIPv6(ip);
  return true;
};

export class UnsafeUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeUrlError";
  }
}

export interface AssertPublicUrlOptions {
  /** Default ["http:", "https:"]. */
  protocols?: string[];
  /** Override DNS lookup (tests). Must return every address. */
  resolve?: (hostname: string) => Promise<string[]>;
}

const defaultResolve = async (hostname: string): Promise<string[]> =>
  (await lookup(hostname, { all: true, verbatim: true })).map((entry) => entry.address);

/**
 * Throws `UnsafeUrlError` unless `input` is an http(s) URL whose host resolves
 * only to public addresses. Returns the parsed URL and the resolved addresses.
 *
 * Also send the request with redirects off (`redirect: "manual"` /
 * `maxRedirects: 0`) or re-check each hop, or a public host can redirect to an
 * internal one. DNS can change between this check and the request; for
 * stricter needs pin the resolved address.
 */
export const assertPublicHttpUrl = async (
  input: string,
  { protocols = ["http:", "https:"], resolve = defaultResolve }: AssertPublicUrlOptions = {},
): Promise<{ url: URL; addresses: string[] }> => {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw new UnsafeUrlError("Invalid URL");
  }
  if (!protocols.includes(url.protocol)) throw new UnsafeUrlError("Only http and https URLs are allowed");
  if (url.username || url.password) throw new UnsafeUrlError("URLs with credentials are not allowed");

  const hostname = url.hostname.replace(/^\[|\]$/g, "").replace(/\.$/, "").toLowerCase();
  if (!hostname) throw new UnsafeUrlError("URL has no host");
  if (BLOCKED_HOSTNAMES.has(hostname) || hostname.endsWith(".localhost") || hostname.endsWith(".internal") || hostname.endsWith(".local")) {
    throw new UnsafeUrlError("This host is not allowed");
  }

  let addresses: string[];
  if (isIP(hostname)) addresses = [hostname];
  else {
    try {
      addresses = await resolve(hostname);
    } catch {
      throw new UnsafeUrlError("Host could not be resolved");
    }
  }
  if (addresses.length === 0) throw new UnsafeUrlError("Host could not be resolved");
  if (addresses.some(isPrivateIp)) throw new UnsafeUrlError("This address is not allowed");
  return { url, addresses };
};
