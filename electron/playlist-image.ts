import { createHash } from "node:crypto";
import { nativeImage, type NativeImage } from "electron";

export const PLAYLIST_IMAGE_MAX_BYTES = 20 * 1024 * 1024;

const PLAYLIST_IMAGE_MAX_EDGE = 600;

const JPEG_QUALITY = 90;

export type PlaylistImage = {
  data: Buffer;
  id: string;
  mediaType: "image/jpeg" | "image/png";
};

export function parsePlaylistImage(bytes: Uint8Array): PlaylistImage {
  if (bytes.byteLength > PLAYLIST_IMAGE_MAX_BYTES) {
    throw new Error("Choose an image smaller than 20 MB.");
  }

  const decoded = nativeImage.createFromBuffer(Buffer.from(bytes));

  if (decoded.isEmpty()) throw new Error("Choose a PNG or JPEG image.");

  const image = shrinkToMaxEdge(decoded);

  const [data, mediaType] = hasTransparency(image)
    ? [image.toPNG(), "image/png" as const]
    : [image.toJPEG(JPEG_QUALITY), "image/jpeg" as const];

  return { data, id: createHash("sha256").update(data).digest("hex"), mediaType };
}

function shrinkToMaxEdge(image: NativeImage) {
  const { height, width } = image.getSize();
  const scale = PLAYLIST_IMAGE_MAX_EDGE / Math.max(width, height);

  if (scale >= 1) return image;

  return image.resize({
    height: Math.max(1, Math.round(height * scale)),
    quality: "best",
    width: Math.max(1, Math.round(width * scale)),
  });
}

function hasTransparency(image: NativeImage) {
  const pixels = image.toBitmap();

  for (let alpha = 3; alpha < pixels.length; alpha += 4) {
    if (pixels[alpha] !== 255) return true;
  }

  return false;
}
