import { beforeEach, describe, expect, it, vi } from "vitest";
import { ErroContas } from "@/lib/contas/api";
import { tokenValido } from "@/lib/contas/link-novidades";

const responder = vi.hoisted(() => vi.fn());
vi.mock("@/lib/contas/api", async (original) => ({
  ...(await original<typeof import("@/lib/contas/api")>()), responderNovidades: responder }));
import { POST } from "@/app/api/novidades/sair/route";

const TOKEN = "3f2b8c1e-5d4a-4c6b-9e7f-0a1b2c3d4e5f";
const pedir = (corpo: unknown, origin = "http://localhost:3000") =>
  POST(new Request("http://localhost:3000/api/novidades/sair", { method: "POST",
    headers: { origin, "content-type": "application/json" }, body: JSON.stringify(corpo) }));

beforeEach(() => { responder.mockReset(); vi.stubEnv("URL_PUBLICA_SITE", ""); });

describe("link de saída", () => {
  it("só aceita UUID", () => {
    expect(tokenValido(TOKEN)).toBe(true);
    for (const x of ["", "x", TOKEN + "0", null, [TOKEN]]) expect(tokenValido(x)).toBe(false);
  });
  it("sai e volta sem login", async () => {
    responder.mockResolvedValueOnce({ recebe: false }).mockResolvedValueOnce({ recebe: true });
    expect(await (await pedir({ token: TOKEN, receber: false })).json()).toEqual({ ok: true, recebe: false });
    expect(await (await pedir({ token: TOKEN, receber: true })).json()).toEqual({ ok: true, recebe: true });
    expect(responder.mock.calls).toEqual([[TOKEN, false], [TOKEN, true]]);
  });
  it("recusa outra origem, corpo torto e token fora do formato sem chamar a API", async () => {
    expect((await pedir({ token: TOKEN, receber: false }, "https://outro.exemplo")).status).toBe(403);
    expect((await pedir({ token: TOKEN })).status).toBe(400);
    expect((await pedir({ token: "x", receber: false })).status).toBe(404);
    expect(responder).not.toHaveBeenCalled();
  });
  it("link desconhecido é 404 e falha da API é 503", async () => {
    responder.mockRejectedValueOnce(new ErroContas(404, "x")).mockRejectedValueOnce(new ErroContas(503, "x"));
    expect((await pedir({ token: TOKEN, receber: false })).status).toBe(404);
    expect((await pedir({ token: TOKEN, receber: false })).status).toBe(503);
  });
});
