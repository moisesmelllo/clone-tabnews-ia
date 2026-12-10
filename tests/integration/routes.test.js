import { describe, expect, inject, test } from "vitest";

const baseUrl = inject("baseUrl");

describe("Rotas da aplicação", () => {
  test('GET / retorna status 200 e exibe "Em construção"', async () => {
    const response = await fetch(`${baseUrl}/`);
    const body = await response.text();

    expect(response.status).toBe(200);
    expect(body).toMatch(/em construção/i);
  });

  test("GET em endereço inexistente retorna status 404", async () => {
    const response = await fetch(`${baseUrl}/endereco-que-nao-existe`);

    expect(response.status).toBe(404);
  });
});
