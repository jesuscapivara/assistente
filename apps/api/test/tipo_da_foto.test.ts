/** A foto vai à API com o tipo dos bytes, não o declarado (JPEG marcado como PNG dava 400). */
import { describe, expect, it } from "vitest";
import { tipoDaFoto } from "../src/ia.js";

describe("tipoDaFoto", () => {
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]);
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]);
  it("os bytes ganham do declarado", () => {
    expect(tipoDaFoto(jpeg, "image/png")).toBe("image/jpeg");
    expect(tipoDaFoto(png, "image/jpeg; charset=x")).toBe("image/png");
    expect(tipoDaFoto(Buffer.from("RIFF0000WEBPVP8 "), "application/octet-stream")).toBe("image/webp");
  });
  it("sem assinatura, vale o declarado só se a API lê", () => {
    expect(tipoDaFoto(Buffer.from("xx"), "image/gif")).toBe("image/gif");
    expect(tipoDaFoto(Buffer.from("xx"), "image/heic")).toBeNull();
  });
});
