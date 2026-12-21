export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { uploadImage } from "@/lib/cloudinary";

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return NextResponse.json(
        { error: "No file provided" },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const filename = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.-]/g, "_")}`;
    const result = await uploadImage(buffer, filename);

    return NextResponse.json(result);
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Failed to upload file";
    console.error("POST /api/admin/upload error:", detail);
    const message = /missing permissions/i.test(detail)
      ? "Cloudinary upload is forbidden: this API key lacks create/upload permission. In Cloudinary Console → Settings → API Keys, assign the key the Master Admin role (or create a new key with that role), then update CLOUDINARY_API_KEY/SECRET."
      : /cloud_name|api_key|api_secret/i.test(detail)
        ? "Cloudinary credentials are invalid. Check CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET in .env.local / Vercel."
        : detail;
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
