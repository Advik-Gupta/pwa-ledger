import { describe, expect, it } from "vitest";
import { parseNumber, parseReceipt } from "@/lib/receipt";

const restaurant = `
SRI SAI KRISHNA FAMILY RESTAURANT
#12, 1st Main, Indiranagar, Bengaluru 560038
Ph: 080-41234567, 9876543210
GSTIN: 29ABCDE1234F1Z5
Quick Bill
Bill No: 1243        Date: 12/10/2026  Time: 09:14 PM
Table: 7   Steward: Ravi
Item                 Qty   Rate    Total
1. Ghee Rice          2   120.00   240.00
2. Paneer Butter Masala 1 220.00   220.00
3. Butter Naan        4    45.00   180.00
4. Fresh Lime Soda    2    60.00   120.00
5. Gulab Jamun        1    80.00    80.00
Total Qty: 10
Sub Total                          840.00
CGST @ 2.5%                         21.00
SGST @ 2.5%                         21.00
Round Off                           -0.00
Grand Total                        882.00
Scan & Pay using any UPI app
Thank You! Visit Again
`;

const noisy = `
SRI SAI KRISHNA
Quick Bill
Item Qty Rate Total
1 Ghee Rice 2 12O.00 24O.0O
Paneer Butter Masala 1 220,00 220,00
3. Butter Naan 4 45.00 l80.00
Fresh Lime Soda 2 60.00 12O.00
Gulab Jamun 1 80.00 8O.00
Total Qty: 10
Sub Total 840.00
CGST 2.5% 21.00
SGST 2.5% 21.00
Grand Total 882.00
`;

describe("parseNumber", () => {
  it("fixes OCR confusions in numbers only", () => {
    expect(parseNumber("12O.00")).toBe(120);
    expect(parseNumber("l80.00")).toBe(180);
    expect(parseNumber("220,00")).toBe(220);
    expect(parseNumber("1,240.50")).toBe(1240.5);
    expect(parseNumber("₹450")).toBe(450);
    expect(parseNumber("240/-")).toBe(240);
    expect(parseNumber("(0.40)")).toBe(-0.4);
    expect(parseNumber("Rice")).toBeNull();
    expect(parseNumber("SOS")).toBeNull();
    expect(parseNumber("2.5%")).toBeNull();
  });
});

describe("parseReceipt", () => {
  it("reads the Indian restaurant quick bill", () => {
    const r = parseReceipt(restaurant);
    expect(r.merchant).toBe("Sri Sai Krishna Family Restaurant");
    expect(r.date).toBe("2026-10-12");
    expect(r.time).toBe("21:14");
    expect(r.billNo).toBe("1243");
    expect(r.items.map((i) => [i.name, i.qty, i.totalPaise])).toEqual([
      ["Ghee Rice", 2, 24000],
      ["Paneer Butter Masala", 1, 22000],
      ["Butter Naan", 4, 18000],
      ["Fresh Lime Soda", 2, 12000],
      ["Gulab Jamun", 1, 8000],
    ]);
    expect(r.items.every((i) => !i.flagged)).toBe(true);
    expect(r.subtotalPaise).toBe(84000);
    expect(r.charges.filter((c) => c.kind === "tax").map((c) => c.paise)).toEqual([2100, 2100]);
    expect(r.grandTotalPaise).toBe(88200);
    expect(r.matches).toBe(true);
  });

  it("survives OCR noise in the numbers", () => {
    const r = parseReceipt(noisy);
    expect(r.items).toHaveLength(5);
    expect(r.items[0]).toMatchObject({ name: "Ghee Rice", qty: 2, totalPaise: 24000 });
    expect(r.items[2]).toMatchObject({ name: "Butter Naan", qty: 4, totalPaise: 18000 });
    expect(r.matches).toBe(true);
  });

  it("flags lines where qty times rate is off and trusts the line total", () => {
    const r = parseReceipt("Item Qty Rate Amount\nVeg Biryani 2 150.00 250.00\nTotal 250.00");
    expect(r.items[0]).toMatchObject({ totalPaise: 25000, flagged: true });
  });

  it("handles service charge, discount and round off", () => {
    const r = parseReceipt(`CAFE MOCHA
Description Qty Amount
Cappuccino 2 360.00
Club Sandwich 1 290.00
Subtotal 650.00
Service Charge 10% 65.00
Discount 50.00
CGST 2.5% 16.63
SGST 2.5% 16.63
Round off -0.26
Net Payable 698.00`);
    expect(r.items).toHaveLength(2);
    expect(r.items[0]).toMatchObject({ qty: 2, ratePaise: 18000 });
    expect(r.charges.map((c) => c.kind)).toEqual(["service", "discount", "tax", "tax", "roundoff"]);
    expect(r.grandTotalPaise).toBe(69800);
    expect(r.matches).toBe(true);
  });

  it("finds items without a header row", () => {
    const r = parseReceipt(`Chai Point
MG Road 560001
Masala Chai 2 x 30.00 60.00
Samosa 40.00
TOTAL 100.00`);
    expect(r.items.map((i) => i.name)).toEqual(["Masala Chai", "Samosa"]);
    expect(r.grandTotalPaise).toBe(10000);
    expect(r.matches).toBe(true);
  });

  it("never throws on garbage and keeps the raw text", () => {
    const r = parseReceipt("~~~ ||| ___\n@@ 12\n\n%%%");
    expect(r.items).toHaveLength(0);
    expect(r.matches).toBe(false);
    expect(r.unparsed.length).toBeGreaterThan(0);
    expect(parseReceipt("").items).toEqual([]);
  });
});

describe("reconcile", () => {
  it("uses qty times rate when a misread line total breaks the bill total", () => {
    const r = parseReceipt("Item Qty Rate Total\nGhee Rice 2 120.00 2406.00\nNaan 4 45.00 180.00\nSub Total 420.00\nGrand Total 420.00");
    expect(r.items[0]).toMatchObject({ totalPaise: 24000, flagged: true });
    expect(r.matches).toBe(true);
  });
});
