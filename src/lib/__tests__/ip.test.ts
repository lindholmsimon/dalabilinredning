import { describe, expect, it } from "vitest";
import { isPrivateIp } from "../ip";

describe("isPrivateIp (SSRF-skydd)", () => {
  it("blockerar interna adresser", () => {
    for (const ip of ["127.0.0.1", "10.1.2.3", "172.16.0.1", "172.31.255.255", "192.168.1.1", "169.254.169.254", "0.0.0.0", "100.64.0.1", "::1", "fd00::1", "fe80::1", "::ffff:127.0.0.1", "224.0.0.1"])
      expect(isPrivateIp(ip), ip).toBe(true);
  });
  it("släpper igenom publika adresser", () => {
    for (const ip of ["93.184.216.34", "172.32.0.1", "8.8.8.8", "2606:4700::1111"]) expect(isPrivateIp(ip), ip).toBe(false);
  });
});
