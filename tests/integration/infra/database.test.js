import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseEnv } from "node:util";
import { afterEach, describe, expect, test } from "vitest";
import database from "../../../infra/database.js";

const ENV_KEYS = [
  "DATABASE_URL",
  "POSTGRES_HOST",
  "POSTGRES_PORT",
  "POSTGRES_USER",
  "POSTGRES_DB",
  "POSTGRES_PASSWORD",
  "POSTGRES_CA",
  "POSTGRES_SSL",
  "NODE_ENV",
];

const originalEnv = Object.fromEntries(
  ENV_KEYS.map((key) => [key, process.env[key]]),
);

function restoreEnv() {
  for (const key of ENV_KEYS) {
    if (originalEnv[key] === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = originalEnv[key];
    }
  }
}

function loadDevelopmentEnv() {
  const envFilePath = path.join(process.cwd(), ".env.development");

  if (!existsSync(envFilePath)) {
    return {};
  }

  return parseEnv(readFileSync(envFilePath, "utf8"));
}

afterEach(() => {
  restoreEnv();
});

describe("infra/database", () => {
  test("prefere DATABASE_URL às credenciais separadas e habilita SSL para host remoto", () => {
    process.env.DATABASE_URL =
      "postgresql://neondb_owner:secret@ep-example.us-east-2.aws.neon.tech/neondb?sslmode=require";
    process.env.POSTGRES_HOST = "localhost";
    process.env.POSTGRES_PORT = "5432";
    process.env.POSTGRES_USER = "local_user";
    process.env.POSTGRES_DB = "local_db";
    process.env.POSTGRES_PASSWORD = "local_password";
    delete process.env.POSTGRES_CA;
    delete process.env.POSTGRES_SSL;

    expect(database.getClientConfig()).toEqual({
      connectionString: process.env.DATABASE_URL,
      ssl: true,
    });
    expect(database.getDatabaseName()).toBe("neondb");
  });

  test("desabilita SSL por padrão quando DATABASE_URL aponta para localhost", () => {
    process.env.DATABASE_URL =
      "postgresql://local_user:local_password@localhost:5432/local_db";
    process.env.NODE_ENV = "production";
    delete process.env.POSTGRES_CA;
    delete process.env.POSTGRES_SSL;

    expect(database.getClientConfig()).toEqual({
      connectionString: process.env.DATABASE_URL,
      ssl: false,
    });
  });

  test("usa credenciais separadas quando DATABASE_URL não está definida", () => {
    delete process.env.DATABASE_URL;
    process.env.POSTGRES_HOST = "db.example.com";
    process.env.POSTGRES_PORT = "5432";
    process.env.POSTGRES_USER = "app_user";
    process.env.POSTGRES_DB = "app_db";
    process.env.POSTGRES_PASSWORD = "app_password";
    process.env.NODE_ENV = "production";
    delete process.env.POSTGRES_CA;
    delete process.env.POSTGRES_SSL;

    expect(database.getClientConfig()).toEqual({
      host: "db.example.com",
      port: 5432,
      user: "app_user",
      database: "app_db",
      password: "app_password",
      ssl: true,
    });
    expect(database.getDatabaseName()).toBe("app_db");
  });

  test("respeita POSTGRES_CA e POSTGRES_SSL na configuração de SSL", () => {
    process.env.DATABASE_URL =
      "postgresql://neondb_owner:secret@ep-example.us-east-2.aws.neon.tech/neondb";
    process.env.POSTGRES_CA = "-----BEGIN CERTIFICATE-----";

    expect(database.getClientConfig().ssl).toEqual({
      ca: "-----BEGIN CERTIFICATE-----",
    });

    delete process.env.POSTGRES_CA;
    process.env.POSTGRES_SSL = "false";
    expect(database.getClientConfig().ssl).toBe(false);

    process.env.POSTGRES_SSL = "true";
    process.env.DATABASE_URL =
      "postgresql://local_user:local_password@localhost:5432/local_db";
    expect(database.getClientConfig().ssl).toBe(true);
  });

  test("conecta ao banco real preferindo DATABASE_URL mesmo com credenciais separadas inválidas", async () => {
    const devEnv = loadDevelopmentEnv();
    const host = originalEnv.POSTGRES_HOST ?? devEnv.POSTGRES_HOST;
    const port = originalEnv.POSTGRES_PORT ?? devEnv.POSTGRES_PORT;
    const user = originalEnv.POSTGRES_USER ?? devEnv.POSTGRES_USER;
    const db = originalEnv.POSTGRES_DB ?? devEnv.POSTGRES_DB;
    const password = originalEnv.POSTGRES_PASSWORD ?? devEnv.POSTGRES_PASSWORD;

    process.env.DATABASE_URL = `postgresql://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}:${port}/${encodeURIComponent(db)}`;
    process.env.POSTGRES_HOST = "invalid-host.local";
    process.env.POSTGRES_PASSWORD = "wrong-password";
    process.env.POSTGRES_DB = "wrong-db";
    delete process.env.POSTGRES_CA;
    delete process.env.POSTGRES_SSL;

    const result = await database.query("SELECT current_database() AS name;");
    expect(result.rows[0].name).toBe(db);
  });
});
