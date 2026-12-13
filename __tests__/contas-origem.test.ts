import { describe, expect, it } from "vitest";
import { origemPermitida } from "@/lib/contas/origem";

const PUBLICA = "https://dados.ibi-observatorio.org";
const JSON_CT = "application/json";

describe("origemPermitida (CSRF)", () => {
  it("aceita a origem exata do site público com JSON", () => {
    expect(origemPermitida(PUBLICA, JSON_CT, true, PUBLICA)).toBe(true);
    expect(origemPermitida(PUBLICA, "application/json; charset=utf-8", true, `${PUBLICA}/`)).toBe(true);
    expect(origemPermitida(PUBLICA, "Application/JSON", true, PUBLICA)).toBe(true);
  });
  it("recusa outra origem, subdomínio, esquema ou porta diferentes", () => {
    for (const o of ["https://evil.example", "https://dados.ibi-observatorio.org.evil.example",
                     "http://dados.ibi-observatorio.org", "https://dados.ibi-observatorio.org:8443",
                     "https://sub.dados.ibi-observatorio.org"])
      expect(origemPermitida(o, JSON_CT, true, PUBLICA)).toBe(false);
  });
  it("recusa Origin ausente, vazio, 'null', malformado ou com caminho", () => {
    for (const o of [null, undefined, "", "null", "not a url", `${PUBLICA}/inscricao`])
      expect(origemPermitida(o, JSON_CT, true, PUBLICA)).toBe(false);
  });
  it("com corpo, exige application/json (form de outro site usa text/plain ou urlencoded)", () => {
    for (const ct of [null, undefined, "", "text/plain", "application/x-www-form-urlencoded",
                      "multipart/form-data; boundary=x", "application/jsonp", "xapplication/json"])
      expect(origemPermitida(PUBLICA, ct, true, PUBLICA)).toBe(false);
  });
  it("sem exigir JSON, o Content-Type não importa", () => {
    expect(origemPermitida(PUBLICA, null, false, PUBLICA)).toBe(true);
    expect(origemPermitida("https://evil.example", null, false, PUBLICA)).toBe(false);
  });
  it("sem URL_PUBLICA_SITE (desenvolvimento) só http://localhost:* passa", () => {
    for (const vazio of [undefined, null, "", "  "]) {
      expect(origemPermitida("http://localhost:3001", JSON_CT, true, vazio)).toBe(true);
      expect(origemPermitida("http://localhost", JSON_CT, true, vazio)).toBe(true);
      expect(origemPermitida("https://localhost:3001", JSON_CT, true, vazio)).toBe(false);
      expect(origemPermitida("http://localhost.evil.example", JSON_CT, true, vazio)).toBe(false);
      expect(origemPermitida("http://127.0.0.1:3001", JSON_CT, true, vazio)).toBe(false);
      expect(origemPermitida("https://evil.example", JSON_CT, true, vazio)).toBe(false);
    }
  });
  it("com URL_PUBLICA_SITE definida, localhost deixa de valer", () => {
    expect(origemPermitida("http://localhost:3001", JSON_CT, true, PUBLICA)).toBe(false);
  });
  it("URL_PUBLICA_SITE inválida recusa tudo (falha fechada)", () => {
    expect(origemPermitida(PUBLICA, JSON_CT, true, "isso não é url")).toBe(false);
  });
});
