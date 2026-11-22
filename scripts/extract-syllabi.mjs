import fs from "fs";
import path from "path";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const pdf = require("pdf-parse");

const files = [
  ["bscit-2024-fy", "1_lMWlyxO0Bg4_owCIMp4gj0UYkTRvRwQ"],
  ["bscit-2024-sy", "1HBOtRVNXLUewmSRmzzM-sreYM5H7Rda3"],
  ["bsccs-2024-fy", "1F5KkgtP_StyWInl2_Ht4qqOQ3A3m56rm"],
  ["bsccs-2024-sy", "1K3LHHc3cYxGGMSSX7aW9jzJWeuDMOLsQ"],
  ["bscit-2016-fy", "1QuNzw1DSD-_PvPsiuXJiAHsEfV2oNGCv"],
  ["bscit-2016-sy", "1DnllYe-pCUT9FWVEouxfaLahZUQ-xBJU"],
  ["bscit-2016-ty", "1TGP7o93g1Z2s9vjSqhOJOXwqL_WKNe0J"],
  ["bsccs-2016-fy", "1XrKSorm0lLU2yMFpn5oqslwTuPam6eGu"],
  ["bsccs-2016-sy", "1vRWLtM2BVXU5mRQvSvHSBhB-Mzu0vgQN"],
  ["bsccs-2016-ty", "1x9hhtaab78-w2XcQhi8Srok3oJYy8ien"],
];
const outDir = "/tmp/opencode/syllabi";
fs.mkdirSync(outDir, { recursive: true });

async function dl(id) {
  const u = "https://drive.google.com/uc?export=download&id=" + id;
  let r = await fetch(u);
  if (!r.ok) throw new Error("dl " + id + " " + r.status);
  const ct = r.headers.get("content-type") || "";
  let buf = Buffer.from(await r.arrayBuffer());
  // handle confirm token/virus scan warning page for large files
  if (ct.includes("text/html")) {
    const html = buf.toString("utf8");
    let m = html.match(/confirm=([0-9A-Za-z_]+)&/);
    let confirm = m ? m[1] : null;
    if (!confirm) {
      const m2 = html.match(/name="confirm" value="([^"]+)"/);
      if (m2) confirm = m2[1];
    }
    const uuidM = html.match(/name="uuid" value="([^"]+)"/);
    if (confirm) {
      let u2 = u + "&confirm=" + confirm;
      if (uuidM) u2 += "&uuid=" + uuidM[1];
      r = await fetch(u2);
      buf = Buffer.from(await r.arrayBuffer());
    } else {
      // try usercontent direct form
      const action = html.match(/action="([^"]*download[^"]*)"/);
      if (action) {
        const url = action[1].replace(/&amp;/g, "&");
        r = await fetch(url);
        buf = Buffer.from(await r.arrayBuffer());
      }
    }
  }
  return buf;
}

for (const [name, id] of files) {
  try {
    console.log("processing", name);
    const buf = await dl(id);
    fs.writeFileSync(path.join(outDir, name + ".pdf"), buf);
    const ctGuess = buf.slice(0, 5).toString();
    if (!ctGuess.startsWith("%PDF")) {
      console.error("not pdf", name, ctGuess, buf.length);
      continue;
    }
    const data = await pdf(buf);
    fs.writeFileSync(path.join(outDir, name + ".txt"), data.text || "");
    console.log("ok", name, buf.length, data.numpages, (data.text || "").length);
  } catch (e) {
    console.error("err", name, e && e.message ? e.message : e);
  }
}
