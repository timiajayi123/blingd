import { Databases, Storage } from "node-appwrite";
import { NativeAppwriteClient } from "@/lib/nativeAppwriteClient";
import { getServerAppwriteConfig } from "@/lib/serverAppwriteConfig";

const config = getServerAppwriteConfig();
const serverClient = new NativeAppwriteClient()
  .setEndpoint(config.endpoint.replace(/\/$/, ""))
  .setProject(config.projectId)
  .setKey(config.apiKey);

export const serverDatabase = new Databases(serverClient);
export const serverStorage = new Storage(serverClient);
export { serverClient };
