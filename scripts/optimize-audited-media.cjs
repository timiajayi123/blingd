const { Client, Storage } = require("node-appwrite");
const { InputFile } = require("node-appwrite/file");
const sharp = require("sharp");
const crypto = require("node:crypto");
const fs = require("node:fs");
// Only the files observed in the seven-day outbound audit are included.
const ids = ["bd_9297c5c137d9613a30e5233f","bd_db0e255b8ad23a72abbd9ede","bd_ae70c682f31b5bc5a27d0f30","bd_fbc5f4e131df16300b87cfc8","bd_179c41cf7ab9033947a934a7","bd_39372a93935f8e23f66471e2","bd_4391a7c09bed1033f531f7b5","bd_130d8e2e2e95c12c093616da","bd_d399642b61fc4cfd76365624","bd_272cc7735577a3af509f2b2f","bd_5bb1515b8b4013490306efc6","bd_2c0b4ce5e441245c25ff6696","bd_1a7045d1274321dcae8823e4","bd_97b7f0dbad5506395bfe840f","bd_7bfa6447bb31e554729f4c8c","bd_bbf4bc0a29957997050ad29d","bd_963967e35ece77dc39892708","bd_8e5aafb0b23764a999c8ab3e","bd_e2eb01160decad55084228af","bd_5880d0dd1b5ba7bfc01de37e","bd_2d544b2fe6fa9ec89d625054","bd_39d1d3da1ab4457ed0dfd4b5","bd_695664cde1e03aec2158449f","bd_1e24c403799f1e0ff8784dc2","bd_12273386792b13d42446a33b","bd_7a7cfab6402de4cf1713607b","bd_b87c497bfcc78a6fe5ddb236","bd_f71128e9cb7d38ff4d6c0de2","bd_2384f3744c94f6a557654de0","bd_139dcdfbb13d69c86f9891d0","bd_a429a5c3ca737b33647f323c"];
const project = "6abbe74100349fb57ed4", bucket = "blingd_media";
const endpoint = "https://fra.cloud.appwrite.io/v1";
const key = process.env.APPWRITE_API_KEY;
if (!key) throw Error("APPWRITE_API_KEY is required");
const storage = new Storage(new Client().setEndpoint(endpoint).setProject(project).setKey(key));
const map = {};
let originalBytes = 0, optimizedBytes = 0;
async function main() {
  for (const id of ids) {
    const meta = await storage.getFile(bucket, id);
    if (!/^image\/(png|jpeg|webp|avif)$/.test(meta.mimeType)) continue;
    const res = await fetch(endpoint + "/storage/buckets/" + bucket + "/files/" + id + "/view", {headers: {"X-Appwrite-Project": project, "X-Appwrite-Key": key}});
    if (!res.ok) throw Error("Source read failed: " + id + " " + res.status);
    const src = Buffer.from(await res.arrayBuffer());
    const out = await sharp(src).rotate().resize({width:1920,height:1920,fit:"inside",withoutEnlargement:true}).webp({quality:88,effort:5}).toBuffer();
    if (out.length >= src.length) continue;
    const newId = "bdw_" + crypto.createHash("sha256").update(id + ":v1").digest("hex").slice(0,24);
    if (process.argv.includes("--apply")) {
      try { await storage.getFile(bucket, newId); }
      catch (e) {
        if (e.code !== 404) throw e;
        await storage.createFile(bucket, newId, InputFile.fromBuffer(out, newId + ".webp"), meta.$permissions);
      }
      map[id] = endpoint + "/storage/buckets/" + bucket + "/files/" + newId + "/view?project=" + project;
    }
    originalBytes += src.length; optimizedBytes += out.length;
    console.log(id, src.length, out.length);
  }
  if (process.argv.includes("--apply")) fs.writeFileSync("lib/blingd-optimized-media-map.json", JSON.stringify(map,null,2)+"\n");
  console.log(JSON.stringify({originalBytes, optimizedBytes, mapped:Object.keys(map).length}));
}
main().catch(e=>{console.error(e.message);process.exitCode=1});

