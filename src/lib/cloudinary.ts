import { v2 as cloudinary } from "cloudinary";

// cloudinary.config is safe to call multiple times; keep a flag to configure once
let configured = false;

function ensureConfigured() {
  if (configured) return;
  const cloud_name = process.env.CLOUDINARY_CLOUD_NAME;
  const api_key = process.env.CLOUDINARY_API_KEY;
  const api_secret = process.env.CLOUDINARY_API_SECRET;
  if (!cloud_name || !api_key || !api_secret) {
    throw new Error(
      "Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET."
    );
  }
  cloudinary.config({ cloud_name, api_key, api_secret });
  configured = true;
}

const FOLDER = "crispo-cookies/products";

export async function uploadImage(file: Buffer, filename: string) {
  ensureConfigured();
  return new Promise<{ url: string; publicId: string }>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: FOLDER,
        public_id: filename,
        resource_type: "image",
        timeout: 15000,
      },
      (error, result) => {
        if (error) return reject(error);
        resolve({ url: result!.secure_url, publicId: result!.public_id });
      }
    );
    stream.end(file);
  });
}

export async function deleteImage(publicId: string) {
  ensureConfigured();
  return cloudinary.uploader.destroy(publicId);
}

export default cloudinary;
