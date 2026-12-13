import { afterEach, describe, expect, it, vi } from "vitest";
import { contatoPrivacidade, termoVersao, urlMcp } from "@/lib/contas/config";

describe("config de contas", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("urlMcp tem padrão público", () => {
    vi.stubEnv("URL_MCP_PUBLICA", "");
    expect(urlMcp()).toBe("https://mcp.ibi-observatorio.org/mcp");
  });
  it("termo e contato ausentes são null (a página avisa em vez de inventar)", () => {
    vi.stubEnv("TERMO_VERSAO", "");
    vi.stubEnv("CONTATO_PRIVACIDADE", "");
    expect(termoVersao()).toBeNull();
    expect(contatoPrivacidade()).toBeNull();
  });
});
