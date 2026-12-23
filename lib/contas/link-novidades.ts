// O token do link de saída dos e-mails de novidades é um UUID. Fora do formato, nem chama a API.
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export const tokenValido = (t: unknown): t is string => typeof t === "string" && UUID.test(t);
