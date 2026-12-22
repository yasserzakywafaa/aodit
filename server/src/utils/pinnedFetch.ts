/**
 * fetch() whose connections can only reach public addresses.
 *
 * `assertPublicHttpUrl` checks the URL's DNS answers up front, but fetch()
 * resolves the host again when it connects: a hostile DNS server can answer
 * with a public IP for the check and 169.254.169.254 for the connection (DNS
 * rebinding). This dispatcher checks the address at connect time, in the same
 * lookup the socket uses, so what was checked is what is dialled. The Host
 * header and TLS SNI stay the original hostname.
 */
import { lookup as dnsLookup, type LookupAddress, type LookupOptions } from "node:dns";
import { Agent, fetch as undiciFetch } from "undici";

import { isPrivateIp, UnsafeUrlError } from "@yasserzakywafaa/server-core";

type LookupCallback = (error: NodeJS.ErrnoException | null, address: string | LookupAddress[], family?: number) => void;

/** dns.lookup that fails when any resolved address is private, loopback, link-local or metadata. */
export const publicOnlyLookup = (
  hostname: string,
  options: LookupOptions,
  callback: LookupCallback,
  lookup: typeof dnsLookup = dnsLookup,
): void => {
  lookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error, "");
    const list = addresses as LookupAddress[];
    if (list.length === 0 || list.some((entry) => isPrivateIp(entry.address))) {
      return callback(new UnsafeUrlError("This address is not allowed") as NodeJS.ErrnoException, "");
    }
    if (options.all) return callback(null, list);
    callback(null, list[0].address, list[0].family);
  });
};

let agent: Agent | undefined;
const publicOnlyAgent = () =>
  (agent ??= new Agent({ connect: { lookup: publicOnlyLookup as never } }));

export type PinnedResponse = Awaited<ReturnType<typeof undiciFetch>>;

/** fetch() for user-supplied URLs; never follows redirects. `allowPrivate` for on-prem installs. */
export const pinnedFetch = (
  url: string,
  init: Parameters<typeof undiciFetch>[1] = {},
  { allowPrivate = false }: { allowPrivate?: boolean } = {},
): Promise<PinnedResponse> =>
  undiciFetch(url, {
    ...init,
    redirect: "manual",
    ...(allowPrivate ? {} : { dispatcher: publicOnlyAgent() }),
  });
