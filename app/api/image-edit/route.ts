import { NextResponse } from "next/server";
import { Config } from "@/lib/appwriteConfig";

const imageKitEndpoint = process.env.NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT;

function isAllowedImageSource(value: URL) {
  const configuredHosts = [
    imageKitEndpoint,
    Config.endpoint,
  ]
    .filter(Boolean)
    .flatMap((entry) => {
      try {
        return [new URL(entry as string).hostname];
      } catch {
        return [];
      }
    });

  return configuredHosts.includes(value.hostname);
}

export async function GET(request: Request) {
  const rawUrl = new URL(request.url).searchParams.get("url");
  if (!rawUrl) return NextResponse.json({ error: "Missing image URL" }, { status: 400 });

  let source: URL;
  try {
    source = new URL(rawUrl);
  } catch {
    return NextResponse.json({ error: "Invalid image URL" }, { status: 400 });
  }

  if (!/^https?:$/.test(source.protocol) || !isAllowedImageSource(source)) {
    return NextResponse.json({ error: "Image source is not allowed" }, { status: 403 });
  }

  try {
    const response = await fetch(source, { cache: "no-store" });
    if (!response.ok || !response.body) {
      return NextResponse.json({ error: "Could not fetch image" }, { status: 502 });
    }

    return new NextResponse(response.body, {
      headers: {
        "Content-Type": response.headers.get("content-type") || "image/jpeg",
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch {
    return NextResponse.json({ error: "Could not fetch image" }, { status: 502 });
  }
}
