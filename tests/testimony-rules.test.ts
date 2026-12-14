import { expect, it } from "vitest";
import { KINDS, cleanBody, cleanLine, needsBody } from "@/lib/testimony-rules";

it("preserves multilingual text and paragraph breaks while removing control characters", () => {
  expect(cleanLine("authorName", "  آمنة   بن عمر  ")).toBe("آمنة بن عمر");
  expect(cleanBody("  ذكرى\r\n\r\nMémoire\u0000  ")).toBe("ذكرى\n\nMémoire");
});

it("requires a transcript for audio and video and a body for text", () => {
  expect(KINDS.filter(needsBody)).toEqual(["text", "audio", "video"]);
});
