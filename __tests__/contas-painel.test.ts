import { describe, expect, it } from "vitest";
import { ehAdmin } from "@/lib/contas/admins";
import { periodoDaBusca } from "@/lib/contas/periodo";

describe("ehAdmin", () => {
  const ok = (email: string) => ({ email, emailVerified: true });
  it("compara sem caixa e sem espaços", () => {
    expect(ehAdmin(ok("Bruno@Exemplo.org"), " bruno@exemplo.org , outro@x.org")).toBe(true);
  });
  it("lista vazia ou e-mail ausente nega", () => {
    expect(ehAdmin(ok("a@b.org"), "")).toBe(false);
    expect(ehAdmin(undefined, "a@b.org")).toBe(false);
  });
  it("e-mail NÃO verificado nega, mesmo na lista (auditoria A-05)", () => {
    expect(ehAdmin({ email: "a@b.org", emailVerified: false }, "a@b.org")).toBe(false);
    expect(ehAdmin({ email: "a@b.org" }, "a@b.org")).toBe(false);
  });
});

describe("periodoDaBusca", () => {
  const hoje = new Date("2026-09-28T12:00:00-03:00");
  it("padrão: últimos 30 dias até hoje", () => {
    expect(periodoDaBusca({}, hoje)).toEqual({ desde: "2026-08-30", ate: "2026-09-28" });
  });
  it("aceita datas válidas", () => {
    expect(periodoDaBusca({ desde: "2026-09-01", ate: "2026-09-10" }, hoje))
      .toEqual({ desde: "2026-09-01", ate: "2026-09-10" });
  });
  it("período de até 366 dias passa; mais que isso (a API recusa) cai no padrão", () => {
    expect(periodoDaBusca({ desde: "2025-09-28", ate: "2026-09-29" }, hoje))
      .toEqual({ desde: "2025-09-28", ate: "2026-09-29" }); // 366 dias de diferença
    expect(periodoDaBusca({ desde: "2025-09-27", ate: "2026-09-29" }, hoje))
      .toEqual({ desde: "2026-08-30", ate: "2026-09-28" }); // 367
    expect(periodoDaBusca({ desde: "2000-01-01", ate: "2026-09-28" }, hoje).desde).toBe("2026-08-30");
  });
  it("data inválida ou invertida cai no padrão", () => {
    expect(periodoDaBusca({ desde: "2026-13-01", ate: "x" }, hoje).ate).toBe("2026-09-28");
    expect(periodoDaBusca({ desde: "2026-09-10", ate: "2026-09-01" }, hoje).desde).toBe("2026-08-30");
  });
});
