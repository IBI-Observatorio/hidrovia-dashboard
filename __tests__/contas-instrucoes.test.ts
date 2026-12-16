import { describe, expect, it } from "vitest";
import { exemploCurl, passosClaude, passosInscricao } from "@/lib/contas/instrucoes";

describe("instruções de uso", () => {
  it("curl usa X-API-Key e a origem da documentação", () => {
    const c = exemploCurl("ibi_abc", "https://mcp.exemplo.org/docs");
    expect(c).toContain('-H "X-API-Key: ibi_abc"');
    expect(c).toContain("https://mcp.exemplo.org/v1/paineis");
  });
  it("passos do claude.ai citam a URL da MCP e o login Google", () => {
    const p = passosClaude("https://mcp.exemplo.org/mcp");
    expect(p.join(" ")).toContain("https://mcp.exemplo.org/mcp");
    expect(p.join(" ").toLowerCase()).toContain("google");
  });
  it("passos antes do login: inscrição, conector com a URL da MCP e a mesma conta", () => {
    const p = passosInscricao("https://mcp.exemplo.org/mcp");
    expect(p).toHaveLength(3);
    expect(p[0].texto.toLowerCase()).toContain("google");
    expect(p[1].endereco).toBe("https://mcp.exemplo.org/mcp");
    expect(p[2].texto).toContain("mesma conta Google");
  });
});
