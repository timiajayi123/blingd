import { Storage, ID, Query, Permission, Role } from "node-appwrite";
import { NativeAppwriteClient } from "@/lib/nativeAppwriteClient";
import { InputFile } from "node-appwrite/file";
import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/adminAuth";

const client = new NativeAppwriteClient()
  .setEndpoint(process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT || "https://fra.cloud.appwrite.io/v1")
  .setProject(process.env.APPWRITE_PROJECT_ID || process.env.NEXT_PUBLIC_APPWRITE_PROJECT || "unconfigured_source_project")
  .setKey(process.env.APPWRITE_API_KEY || "");

const storage = new Storage(client);
const BUCKET_ID = process.env.NEXT_PUBLIC_APPWRITE_BUCKET_ID || "storefront_media"; // Make sure to set this in env!

export async function POST(req: Request) {
  try {
    if (!isAdminRequest(req)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }
    if (!(file instanceof File) || !/^(image\/(jpeg|png|webp|avif|gif)|video\/(mp4|webm))$/.test(file.type) || file.size > 25 * 1024 * 1024) {
      return NextResponse.json({ error: "Upload an image or video up to 25 MB." }, { status: 400 });
    }

    // Convert File to Buffer
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // Create a Blob or use the buffer with Appwrite's InputFile
    // The shared Appwrite media bucket is used by several sites. Prefix
    // BLING'D files so they remain easy to identify when moving or cleaning up.
    const storedName = file.name.startsWith('BLINGD__') ? file.name : `BLINGD__${file.name}`;
    const uploadedFile = await storage.createFile(
      BUCKET_ID,
      ID.unique(),
      InputFile.fromBuffer(buffer, storedName),
      [Permission.read(Role.any())]
    );

    return NextResponse.json({ 
      success: true, 
      fileId: uploadedFile.$id,
      fileName: file.name,
      storageLabel: 'BLING’D',
      url: `${client.config.endpoint}/storage/buckets/${encodeURIComponent(BUCKET_ID)}/files/${encodeURIComponent(uploadedFile.$id)}/view?project=${encodeURIComponent(client.config.project)}`,
    });
  } catch (error: any) {
    console.error("Upload error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export { ID, Query };
