import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import net from "node:net";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { parseEnv } from "node:util";

const require = createRequire(import.meta.url);
const HOST = "127.0.0.1";
const STARTUP_TIMEOUT_MS = 30_000;
const SHUTDOWN_TIMEOUT_MS = 5_000;

function getAvailablePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, HOST, () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        server.close(() => reject(new Error("Não foi possível alocar porta.")));
        return;
      }

      const { port } = address;
      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }
        resolve(port);
      });
    });
  });
}

async function waitForServer(baseUrl, serverProcess, getLogs) {
  const deadline = Date.now() + STARTUP_TIMEOUT_MS;

  while (Date.now() < deadline) {
    if (serverProcess.exitCode !== null || serverProcess.signalCode !== null) {
      throw new Error(
        `O servidor Next.js encerrou inesperadamente (código ${serverProcess.exitCode}, sinal ${serverProcess.signalCode}).\n${getLogs()}`,
      );
    }

    try {
      await fetch(baseUrl);
      return;
    } catch {
      await delay(200);
    }
  }

  throw new Error(
    `Tempo limite excedido ao aguardar o servidor Next.js em ${baseUrl}.\n${getLogs()}`,
  );
}

function sendSignal(serverProcess, signal) {
  if (!serverProcess.pid) return;

  if (process.platform !== "win32") {
    try {
      process.kill(-serverProcess.pid, signal);
      return;
    } catch (error) {
      if (error.code === "ESRCH") return;
    }
  }

  serverProcess.kill(signal);
}

async function stopServer(serverProcess) {
  if (serverProcess.exitCode !== null || serverProcess.signalCode !== null) {
    return;
  }

  const exitPromise = new Promise((resolve) => {
    serverProcess.once("exit", resolve);
  });

  sendSignal(serverProcess, "SIGTERM");

  const exitedGracefully = await Promise.race([
    exitPromise.then(() => true),
    delay(SHUTDOWN_TIMEOUT_MS, false, { ref: false }),
  ]);

  if (!exitedGracefully) {
    sendSignal(serverProcess, "SIGKILL");
    await exitPromise;
  }
}

function loadDevelopmentEnv() {
  const envFilePath = path.join(process.cwd(), ".env.development");

  if (!existsSync(envFilePath)) {
    return {};
  }

  return parseEnv(readFileSync(envFilePath, "utf8"));
}

export async function setup(project) {
  const port = await getAvailablePort();
  const baseUrl = `http://${HOST}:${port}`;
  const nextBin = require.resolve("next/dist/bin/next");
  const developmentEnv = loadDevelopmentEnv();

  const logs = [];
  const serverProcess = spawn(
    process.execPath,
    [nextBin, "start", "-H", HOST, "-p", String(port)],
    {
      cwd: process.cwd(),
      detached: process.platform !== "win32",
      env: {
        ...developmentEnv,
        ...process.env,
        NODE_ENV: "production",
      },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );

  serverProcess.stdout?.on("data", (chunk) => logs.push(chunk.toString()));
  serverProcess.stderr?.on("data", (chunk) => logs.push(chunk.toString()));

  try {
    await waitForServer(baseUrl, serverProcess, () => logs.join(""));
  } catch (error) {
    await stopServer(serverProcess);
    throw error;
  }

  project.provide("baseUrl", baseUrl);

  return async () => {
    await stopServer(serverProcess);
  };
}
