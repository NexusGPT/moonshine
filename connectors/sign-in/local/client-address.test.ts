/* Tests of the address the sign-in limits count (index.ts clientAddress, personHeader): the address of the connection,
   a trusted proxy's X-Forwarded-For, and the header a hosting platform writes. No database, no network: each request is
   made here. The addresses are the reserved examples (203.0.113.x, 198.51.100.x) and invented proxies.
   Run: node --test connectors/sign-in/local/client-address.test.ts */

import { test } from "node:test";
import assert from "node:assert/strict";
import { IncomingMessage } from "node:http";
import { Socket } from "node:net";
import { clientAddress, personHeader, trustedProxies } from "./index.ts";

function requestFrom(peer: string, headers: { [name: string]: string }) {
  const socket = new Socket();
  Object.defineProperty(socket, "remoteAddress", { value: peer });
  const req = new IncomingMessage(socket);
  Object.assign(req.headers, headers);
  return req;
}
const PROXIES = ["::ffff:100.64.0.3", "::ffff:100.64.0.9", "::ffff:100.64.1.4"];
const none = new Set<string>();

test("with MOONSHINE_CLIENT_ADDRESS_HEADER, one person keeps one address through every proxy of the platform", () => {
  const header = personHeader({ MOONSHINE_CLIENT_ADDRESS_HEADER: " X-Real-IP " });
  assert.equal(header, "x-real-ip");
  const seen = PROXIES.map(p => clientAddress(requestFrom(p, { "x-real-ip": "203.0.113.7" }), none, header));
  assert.deepEqual(seen, ["203.0.113.7", "203.0.113.7", "203.0.113.7"]);
  const other = clientAddress(requestFrom(PROXIES[0], { "x-real-ip": "2001:DB8::7" }), none, header);
  assert.equal(other, "2001:db8::7", "two people behind one proxy are two addresses");
});

test("without the setting, the header changes nothing", () => {
  assert.equal(personHeader({}), null);
  const req = requestFrom(PROXIES[0], { "x-real-ip": "203.0.113.7", "x-forwarded-for": "203.0.113.7" });
  assert.equal(clientAddress(req, none, personHeader({})), "100.64.0.3");
  assert.equal(clientAddress(req), "100.64.0.3");
});

test("a header that is missing, empty, doubled or no address counts as the connection, never as free text", () => {
  for (const value of [undefined, "", "unknown", "203.0.113.7, 198.51.100.8", "203.0.113.7:443"]) {
    const headers: { [name: string]: string } = value === undefined ? {} : { "x-real-ip": value };
    assert.equal(clientAddress(requestFrom(PROXIES[1], headers), none, "x-real-ip"), "100.64.0.9", String(value));
  }
});

test("when the header holds no address, a proxy named in MOONSHINE_TRUSTED_PROXIES is still read", () => {
  const trusted = trustedProxies({ MOONSHINE_TRUSTED_PROXIES: "10.0.0.5" });
  const req = requestFrom("10.0.0.5", { "x-forwarded-for": "198.51.100.8" });
  assert.equal(clientAddress(req, trusted, "x-real-ip"), "198.51.100.8");
});

test("a setting that is no header name is left out, and said without its value", t => {
  const said: string[] = [];
  t.mock.method(console, "error", (line: string) => said.push(line));
  assert.equal(personHeader({ MOONSHINE_CLIENT_ADDRESS_HEADER: "x real ip: 1" }), null);
  assert.equal(said.length, 1);
  assert.match(said[0], /MOONSHINE_CLIENT_ADDRESS_HEADER: not the name of a header, left out/);
  assert.doesNotMatch(said[0], /x real ip/);
});
