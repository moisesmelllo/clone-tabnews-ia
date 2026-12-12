import { describe, expect, inject, test } from "vitest";

const baseUrl = inject("baseUrl");

describe("GET /api/v1/status", () => {
  test("retorna status 200 com data/hora atual e informações do banco de dados", async () => {
    const beforeRequest = Date.now();
    const response = await fetch(`${baseUrl}/api/v1/status`);
    const afterRequest = Date.now();

    expect(response.status).toBe(200);

    const responseBody = await response.json();

    expect(responseBody.updated_at).toBeDefined();
    const parsedUpdatedAt = new Date(responseBody.updated_at);
    expect(responseBody.updated_at).toBe(parsedUpdatedAt.toISOString());
    expect(parsedUpdatedAt.getTime()).toBeGreaterThanOrEqual(beforeRequest);
    expect(parsedUpdatedAt.getTime()).toBeLessThanOrEqual(afterRequest);

    expect(responseBody.dependencies.database.version).toBe("19.0");
    expect(responseBody.dependencies.database.max_connections).toBe(100);
    expect(responseBody.dependencies.database.opened_connections).toBe(1);
  });
});
