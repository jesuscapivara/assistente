import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { textoDoArquivo } from "../src/documento_office.js";

const zip = (arquivos: Record<string, string>) => Buffer.from(zipSync(Object.fromEntries(Object.entries(arquivos).map(([n, t]) => [n, strToU8(t)]))));

describe("leitura de Word, Excel e demais", () => {
  it("Word: parágrafos e entidades", async () => {
    const b = zip({
      "word/document.xml":
        '<w:document><w:body><w:p><w:r><w:t>Proposta &amp; contrato</w:t></w:r></w:p><w:p><w:r><w:t xml:space="preserve">Valor: R$ 12.000</w:t></w:r></w:p></w:body></w:document>',
    });
    expect(await textoDoArquivo("proposta.docx", "application/octet-stream", b)).toEqual({ texto: "Proposta & contrato\nValor: R$ 12.000", tipo: "Word" });
  });

  it("Excel: abas pelo nome, textos compartilhados, números e coluna vazia", async () => {
    const b = zip({
      "xl/workbook.xml": '<workbook><sheets><sheet name="Orçamento" sheetId="1"/></sheets></workbook>',
      "xl/sharedStrings.xml": "<sst><si><t>Item</t></si><si><t>Total</t></si><si><r><t>Conc</t></r><r><t>reto</t></r></si></sst>",
      "xl/worksheets/sheet1.xml":
        '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="s"><v>1</v></c></row><row r="2"><c r="A2" t="s"><v>2</v></c><c r="C2"><v>4500.5</v></c></row></sheetData></worksheet>',
    });
    const r = await textoDoArquivo("obra.xlsx", "", b);
    expect(r).toEqual({ texto: "## Orçamento\nItem | | Total\nConcreto | | 4500.5", tipo: "planilha" });
  });

  it("PowerPoint em ordem de slide, RTF e formato antigo", async () => {
    const b = zip({ "ppt/slides/slide10.xml": "<a:p><a:t>Fim</a:t></a:p>", "ppt/slides/slide2.xml": "<a:p><a:t>Começo</a:t></a:p>" });
    const p = await textoDoArquivo("apres.pptx", "", b);
    expect(p.texto.indexOf("Começo")).toBeLessThan(p.texto.indexOf("Fim"));
    expect((await textoDoArquivo("a.rtf", "", Buffer.from("{\\rtf1\\ansi Ol\\'e1 mundo\\par fim}", "latin1"))).texto).toBe("Olá mundo\nfim");
    expect(await textoDoArquivo("velho.doc", "application/msword", Buffer.from("xx"))).toMatchObject({ texto: "", motivo: expect.stringMatching(/formato antigo/) });
    expect(await textoDoArquivo("quebrado.docx", "", Buffer.from("não é zip"))).toMatchObject({ texto: "", motivo: expect.stringMatching(/corrompido/) });
  });
});
