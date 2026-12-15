import { describe, expect, it } from "vitest";
import { familyTemplate, parseFamilyFile, sameMartyrName } from "@/lib/family-import";
import { can, needsSecondFactor } from "@/lib/perms";

const csv = (text: string) => parseFamilyFile("people.csv", Buffer.from(text));

describe("family accounts file", () => {
  it("reads French and Arabic headers, with either separator", async () => {
    const row = { line: 2, fullName: "سلمى بن عمر", phone: "20123456", email: "salma@gmail.com", martyrName: "أحمد بن عمر", martyrId: "" };
    expect(await csv("﻿Nom complet;Téléphone;Gmail;Nom du martyr\r\nسلمى بن عمر;20123456;salma@gmail.com;أحمد بن عمر\r\n")).toEqual([row]);
    expect(await csv("الاسم الكامل,رقم الهاتف,البريد الإلكتروني,اسم الشهيد\nسلمى بن عمر,20123456,salma@gmail.com,أحمد بن عمر\n")).toEqual([row]);
  });

  it("keeps incomplete rows, so the person importing sees them", async () => {
    expect(await csv("name,phone,email,martyr\n,,,\nAli,,,\n")).toMatchObject([{ line: 3, fullName: "Ali", phone: "", email: "" }]);
  });

  it("falls back to the Arabic Windows encoding", async () => {
    const bytes = Buffer.concat([Buffer.from("name,phone,email,martyr\n"), Buffer.from([0xda, 0xe1, 0xed]), Buffer.from(",2,,\n")]);
    expect((await parseFamilyFile("a.csv", bytes))[0].fullName).toBe("علي");
  });

  it("offers a template that its own reader accepts", async () => {
    // Recognised columns, no data yet: the only complaint is the missing rows.
    await expect(parseFamilyFile("t.xlsx", await familyTemplate())).rejects.toThrow("أيّ سطر");
  });

  it("names missing columns and refuses other formats", async () => {
    await expect(csv("name,phone\nA,1\n")).rejects.toThrow("البريد الإلكتروني، اسم الشهيد");
    await expect(parseFamilyFile("old.xls", Buffer.alloc(1))).rejects.toThrow("xlsx");
    await expect(parseFamilyFile("bad.xlsx", Buffer.from("nope"))).rejects.toThrow("Excel");
    await expect(csv("name,phone,email,martyr\n" + "a,1,,\n".repeat(501))).rejects.toThrow("500");
  });

  it("treats spelling variants as the same martyr, but never a similar name", () => {
    const m = { firstNameAr: "أحمد", lastNameAr: "بن صالحة", firstNameFr: "Ahmed", lastNameFr: "Ben Salha" };
    expect(sameMartyrName("احمد  بن صالحه", m)).toBe(true);
    expect(sameMartyrName("AHMED BEN-SALHA", m)).toBe(true);
    expect(sameMartyrName("محمد بن صالحة", m)).toBe(false);
    expect(sameMartyrName("", { ...m, firstNameFr: null, lastNameFr: null })).toBe(false);
  });
});

describe("family account permissions", () => {
  it("lets administrators and editors import, and both need a second factor", () => {
    expect(["admin", "editor", "reviewer"].map((r) => [can(r, "family.accounts"), needsSecondFactor(r)]))
      .toEqual([[true, true], [true, true], [false, false]]);
    expect(can("editor", "users.manage")).toBe(false);
  });
});
