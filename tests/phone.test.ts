import { describe, expect, it } from "vitest";
import { cleanEmail, formatPhone, looksLikePhone, normalizePhone, parseVCard } from "@/lib/phone";

describe("phone numbers", () => {
  it("reads Indian numbers however they are written", () => {
    for (const raw of ["9876543210", "98765 43210", "+91 98765 43210", "+919876543210", "09876543210", "919876543210", "0091 98765-43210", "(987) 654-3210"]) {
      expect(normalizePhone(raw)).toBe("+919876543210");
    }
  });

  it("keeps other countries when a + is given", () => {
    expect(normalizePhone("+1 415 555 0100")).toBe("+14155550100");
    expect(normalizePhone("+44 20 7946 0958")).toBe("+442079460958");
  });

  it("rejects things that are not mobile numbers", () => {
    for (const raw of ["", "12345", "5876543210", "abc", "+91 98765", "+1234567", "98765432101234"]) expect(normalizePhone(raw)).toBeNull();
  });

  it("tells numbers from usernames when signing in", () => {
    expect(looksLikePhone("98765 43210")).toBe(true);
    expect(looksLikePhone("+919876543210")).toBe(true);
    expect(looksLikePhone("advik")).toBe(false);
    expect(looksLikePhone("user_2024")).toBe(false);
  });

  it("formats for display", () => {
    expect(formatPhone("+919876543210")).toBe("+91 98765 43210");
    expect(formatPhone("+14155550100")).toBe("+14155550100");
    expect(formatPhone(undefined)).toBe("");
  });

  it("checks emails loosely", () => {
    expect(cleanEmail(" Me@Mail.COM ")).toBe("me@mail.com");
    expect(cleanEmail("nope@")).toBeNull();
    expect(cleanEmail("a b@c.de")).toBeNull();
  });
});

describe("contact files", () => {
  it("reads names and every number from an iPhone export", () => {
    const vcf = [
      "BEGIN:VCARD",
      "VERSION:3.0",
      "N:Sharma;Riya;;;",
      "FN:Riya Sharma",
      "item1.TEL;type=pref:+91 98765 43210",
      "TEL;type=HOME:080 2345 6789",
      "END:VCARD",
      "BEGIN:VCARD",
      "VERSION:3.0",
      "N:Khan;Arjun;;;",
      "TEL;TYPE=CELL:98111",
      " 22333",
      "END:VCARD",
      "BEGIN:VCARD",
      "FN:No Number",
      "END:VCARD",
    ].join("\r\n");
    expect(parseVCard(vcf)).toEqual([
      { name: "Riya Sharma", phones: ["+91 98765 43210", "080 2345 6789"] },
      { name: "Arjun Khan", phones: ["9811122333"] },
    ]);
  });

  it("handles tel: values and escaped commas", () => {
    expect(parseVCard("BEGIN:VCARD\nFN:Doe\\, Jane\nTEL;VALUE=uri:tel:+14155550100\nEND:VCARD")).toEqual([{ name: "Doe, Jane", phones: ["+14155550100"] }]);
  });
});
