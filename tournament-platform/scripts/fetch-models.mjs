// Downloads the best-quality cut-out model (about 114 MB) ahead of time, so the first customer does not wait for it.
// Run once after deploying:  npm run models
import fs from "node:fs";
import path from "node:path";

const dir = path.join(process.env.GRAPHICS_MODEL_DIR ?? path.join(process.cwd(), ".data", "models"), "birefnet-lite");
const HF = "https://huggingface.co/onnx-community/BiRefNet_lite-ONNX/resolve/main";
for (const [file, min] of [["config.json", 20], ["preprocessor_config.json", 20], ["onnx/model_fp16.onnx", 100e6]]) {
  const to = path.join(dir, file);
  if (fs.existsSync(to) && fs.statSync(to).size >= min) { console.log(`have ${file}`); continue; }
  fs.mkdirSync(path.dirname(to), { recursive: true });
  const res = await fetch(`${HF}/${file}`, { redirect: "follow" });
  if (!res.ok) throw new Error(`${file}: ${res.status}`);
  fs.writeFileSync(to, Buffer.from(await res.arrayBuffer()));
  console.log(`downloaded ${file}`);
}
