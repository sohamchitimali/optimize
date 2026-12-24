export interface CompressedRxPhoto {
  blob: Blob;
  fileName: string;
  contentType: string;
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
  previewUrl: string;
}

export function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

function loadHtmlImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not decode the selected image."));
    };
    img.src = objectUrl;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

/**
 * Resize and compress a camera/gallery prescription photo in the browser
 * so handwriting stays crisp while keeping size around ~80-160 KB.
 */
export async function compressRxPhoto(
  file: File,
  maxDimension = 1440,
  quality = 0.8,
): Promise<CompressedRxPhoto> {
  let sourceWidth = 0;
  let sourceHeight = 0;
  let bitmap: ImageBitmap | null = null;
  let htmlImg: HTMLImageElement | null = null;

  if (typeof createImageBitmap === "function") {
    try {
      bitmap = await createImageBitmap(file, {
        imageOrientation: "from-image",
      });
      sourceWidth = bitmap.width;
      sourceHeight = bitmap.height;
    } catch {
      bitmap = null;
    }
  }

  if (!bitmap) {
    htmlImg = await loadHtmlImage(file);
    sourceWidth = htmlImg.naturalWidth;
    sourceHeight = htmlImg.naturalHeight;
  }

  const scale = Math.min(1, maxDimension / Math.max(sourceWidth, sourceHeight));
  const targetWidth = Math.max(1, Math.round(sourceWidth * scale));
  const targetHeight = Math.max(1, Math.round(sourceHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap?.close();
    throw new Error("Browser 2D canvas unavailable for compression.");
  }

  if (bitmap) {
    ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);
    bitmap.close();
  } else if (htmlImg) {
    ctx.drawImage(htmlImg, 0, 0, targetWidth, targetHeight);
  }

  let contentType = "image/webp";
  let blob = await canvasToBlob(canvas, "image/webp", quality);

  // Safari/older WebKit fallback if WebP encoding is unsupported
  if (!blob || blob.type !== "image/webp") {
    contentType = "image/jpeg";
    blob = await canvasToBlob(canvas, "image/jpeg", quality);
  }

  if (!blob) {
    throw new Error("Image compression failed.");
  }

  const baseName = file.name.replace(/\.[^.]+$/, "") || "rx-photo";
  const ext = contentType === "image/webp" ? "webp" : "jpg";
  const previewUrl = URL.createObjectURL(blob);

  return {
    blob,
    fileName: `${baseName}.${ext}`,
    contentType,
    originalBytes: file.size,
    compressedBytes: blob.size,
    width: targetWidth,
    height: targetHeight,
    previewUrl,
  };
}
