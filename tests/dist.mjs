import { preview } from "vite";
import { spawn } from "node:child_process";
import { once } from "node:events";
const server = await preview({
  preview: { host: "127.0.0.1", port: 0, open: false },
});
try {
  const { port } = server.httpServer.address();
  for (const test of ["ui", "calendar", "layers", "events", "series"]) {
    const child = spawn(process.execPath, [`tests/${test}.mjs`], {
      stdio: "inherit",
      env: { ...process.env, OFFLINE: "1", URL: `http://127.0.0.1:${port}/` },
    });
    const [code] = await once(child, "exit");
    if (code !== 0) throw Error(test);
  }
} finally {
  await server.close();
}
