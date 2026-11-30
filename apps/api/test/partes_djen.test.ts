import { describe, expect, it } from "vitest";
import { partesDoAto, trechoDoAto } from "../src/partes_djen.js";
import { textoLimpo, type ItemDjen } from "../src/djen.js";
import { linhasDePartes, nomeLegivel } from "../src/publicacoes.js";

const dono = { advogado: { nome: "MARCOS DOUGLAS PIRES DE OLIVEIRA", numero_oab: "33226", uf_oab: "PE" } };
const item = (texto: string, extra: Partial<ItemDjen> = {}): ItemDjen =>
  ({ id: 1, hash: "h", data_disponibilizacao: "2026-11-27", numero_processo: "1", texto, destinatarioadvogados: [dono], ...extra }) as ItemDjen;

describe("cliente e parte contrária pelo cabeçalho do ato", () => {
  it("STJ: o rótulo antes do advogado do dono é o cliente", () => {
    const t = "AgInt RELATORA : MINISTRA X AGRAVANTE : COMPANHIA ENERGÉTICA DO CEARÁ ADVOGADO : ANTÔNIO CLETO GOMES - CE005864 AGRAVADO : GD TENORIO ENGENHARIA LTDA ME ADVOGADO : MARCOS DOUGLAS PIRES DE OLIVEIRA - PE033226 ACÓRDÃO Vistos";
    const p = partesDoAto(item(t), "33226", t);
    expect(p).toMatchObject({ cliente: ["GD TENORIO ENGENHARIA LTDA ME"], poloCliente: "P", contra: ["COMPANHIA ENERGÉTICA DO CEARÁ"], fonte: "texto" });
  });
  it("TRF5: REPRESENTANTES POLO PASSIVO aponta a parte do polo, não o advogado", () => {
    const t = "PROCESSO: 0801592 CLASSE: APELAÇÃO CÍVEL (198) POLO ATIVO: COMPANHIA DE DESENVOLVIMENTO DOS VALES POLO PASSIVO:FERNANDO RAFFI GARGANTINI REPRESENTANTES POLO PASSIVO: MARCOS DOUGLAS PIRES DE OLIVEIRA - PE33226 INTIMAÇÃO DE PAUTA";
    expect(partesDoAto(item(t), "33226", t)).toMatchObject({ cliente: ["FERNANDO RAFFI GARGANTINI"], poloCliente: "P", contra: ["COMPANHIA DE DESENVOLVIMENTO DOS VALES"] });
  });
  it("TJPE: Advogado(s) do reclamante logo depois do requerente", () => {
    const t = "Processo nº 1 REQUERENTE: W. A. J. Advogado(s) do reclamante: MARCOS DOUGLAS PIRES DE OLIVEIRA REQUERIDO(A): A. G. M. J. Advogado(s) do reclamado: FABIO INTIMAÇÃO DE ATO";
    expect(partesDoAto(item(t), "33226", t)).toMatchObject({ cliente: ["W. A. J."], poloCliente: "A", contra: ["A. G. M. J."] });
  });
  it("sem o dono no texto, fica quem foi intimado (e o outro polo do cabeçalho)", () => {
    const t = "Processo nº 1 AUTOR(A): TORRES BRASIL LTDA RÉU: REINAUX LTDA - ME PETROLINA, 26 de novembro de 2026. INTIMAÇÃO";
    const p = partesDoAto(item(t, { destinatarios: [{ nome: "TORRES BRASIL LTDA", polo: "A" }] } as Partial<ItemDjen>), "33226", t);
    expect(p).toMatchObject({ cliente: ["TORRES BRASIL LTDA"], poloCliente: "A", contra: ["REINAUX LTDA ME"], fonte: "intimados" });
    expect(linhasDePartes([item(t, { destinatarios: [{ nome: "TORRES BRASIL LTDA", polo: "A" }] } as Partial<ItemDjen>)], ["33226"])).toEqual([
      "👤 Intimado: Torres Brasil LTDA (polo ativo)",
      "⚔️ Contra: Reinaux LTDA ME",
    ]);
  });
  it("o trecho pula o endereço do fórum e a fórmula de praxe", () => {
    const t = "Tribunal de Justiça PÇ SANTOS DUMMONT, CEP: 56302-000 Processo nº 1 AUTOR(A): X INTIMAÇÃO DE DECISÃO - (VIA SISTEMA) Por ordem do(a) Exmo(a). Dr(a). Juiz(a) de Direito da 2ª Vara Cível da Comarca de Petrolina, fica(m) a(s) parte(s) intimada(s) do inteiro teor da Decisão de ID 263494163.";
    expect(trechoDoAto(t)).toBe("INTIMAÇÃO DE DECISÃO - (VIA SISTEMA) fica(m) a(s) parte(s) intimada(s) do inteiro teor da Decisão de ID 263494163.");
  });
  it("nomes legíveis e acentos do eproc", () => {
    expect(nomeLegivel("BANCO DO NORDESTE DO BRASIL S/A")).toBe("Banco do Nordeste do Brasil S/A");
    expect(nomeLegivel("GD TENORIO ENGENHARIA LTDA ME")).toBe("GD Tenorio Engenharia LTDA ME");
    expect(textoLimpo("EXECU&Ccedil;&Atilde;O DE T&Iacute;TULO N&ordm; 1")).toBe("EXECUÇÃO DE TÍTULO Nº 1");
  });
});
