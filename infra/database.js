import { Client } from "pg";

function parseDatabaseUrl(databaseUrl) {
  try {
    return new URL(databaseUrl);
  } catch {
    return null;
  }
}

function getDatabaseHost(databaseUrl) {
  if (databaseUrl) {
    return parseDatabaseUrl(databaseUrl)?.hostname;
  }

  return process.env.POSTGRES_HOST;
}

function isLocalHost(host) {
  return (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "::1" ||
    host === "[::1]"
  );
}

function getSSLValues(databaseUrl) {
  if (process.env.POSTGRES_CA) {
    return {
      ca: process.env.POSTGRES_CA,
    };
  }

  if (process.env.POSTGRES_SSL === "true") {
    return true;
  }

  if (process.env.POSTGRES_SSL === "false") {
    return false;
  }

  const host = getDatabaseHost(databaseUrl);

  if (databaseUrl) {
    return !isLocalHost(host);
  }

  return process.env.NODE_ENV === "production" && !isLocalHost(host);
}

function getDatabaseName() {
  const databaseUrl = process.env.DATABASE_URL?.trim();

  if (databaseUrl) {
    const parsedUrl = parseDatabaseUrl(databaseUrl);
    const databaseName = parsedUrl?.pathname.replace(/^\/+/, "");

    if (databaseName) {
      return decodeURIComponent(databaseName);
    }
  }

  return process.env.POSTGRES_DB;
}

function getClientConfig() {
  const databaseUrl = process.env.DATABASE_URL?.trim();

  if (databaseUrl) {
    return {
      connectionString: databaseUrl,
      ssl: getSSLValues(databaseUrl),
    };
  }

  return {
    host: process.env.POSTGRES_HOST,
    port: process.env.POSTGRES_PORT
      ? Number(process.env.POSTGRES_PORT)
      : undefined,
    user: process.env.POSTGRES_USER,
    database: process.env.POSTGRES_DB,
    password: process.env.POSTGRES_PASSWORD,
    ssl: getSSLValues(),
  };
}

async function getNewClient() {
  const client = new Client(getClientConfig());

  await client.connect();
  return client;
}

async function query(queryObject) {
  let client;

  try {
    client = await getNewClient();
    const result = await client.query(queryObject);
    return result;
  } catch (error) {
    console.error(error);
    throw error;
  } finally {
    await client?.end();
  }
}

const database = {
  query,
  getNewClient,
  getClientConfig,
  getDatabaseName,
};

export default database;
