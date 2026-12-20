import { readdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
const files = await readdir("dist", { recursive: true, withFileTypes: true });
import { relative, join } from "node:path";
const paths = files
  .filter((f) => f.isFile())
  .map(
    (f) =>
      "./" + relative("dist", join(f.parentPath, f.name)).replaceAll("\\", "/"),
  );
await writeFile(
  "dist/sw.js",
  `const name='pelot-calendar-${randomUUID()}'
self.oninstall=e=>e.waitUntil(caches.open(name).then(c=>c.addAll(${JSON.stringify(paths)})))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('pelot-calendar-')&&k!==name).map(k=>caches.delete(k)))).then(()=>clients.claim()))
self.onfetch=e=>{
 if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return
 e.respondWith(caches.open(name).then(c=>c.match(e.request.mode==='navigate'?'./index.html':e.request,{ignoreVary:true})).then(r=>r||fetch(e.request)))
}`,
);
