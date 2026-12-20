import sharp from "sharp";
import { readdir } from "node:fs/promises";
const root = "android/app/src/main/res";
for (const dir of await readdir(root)) {
  if (!/^(drawable|mipmap)/.test(dir)) continue;
  for (const file of await readdir(`${root}/${dir}`)) {
    if (!file.endsWith(".png")) continue;
    const path = `${root}/${dir}/${file}`;
    const { width, height } = await sharp(path).metadata();
    const foreground = file.includes("foreground"),
      splash = file.includes("splash");
    const size = Math.round(
      Math.min(width, height) * (foreground ? 0.56 : splash ? 0.17 : 0.76),
    );
    const icon = await sharp("public/favicon.svg", { density: 900 })
      .resize(size)
      .png()
      .toBuffer();
    await sharp({
      create: {
        width,
        height,
        channels: 4,
        background: foreground ? "#00000000" : "#f5f6f0",
      },
    })
      .composite([{ input: icon }])
      .png()
      .toFile(path);
  }
}
