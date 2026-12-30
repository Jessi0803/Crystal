import { HOME_NOTICE_ORIGINAL_BYTES, HOME_NOTICE_UPLOAD_BYTES } from "@shared/homeNotice";

export async function optimizeHomeNoticeImage(file: File): Promise<string> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("請選擇 JPG、PNG 或 WebP 圖片");
  }
  if (file.size > HOME_NOTICE_ORIGINAL_BYTES) throw new Error("原圖最多 5 MB");

  const image = new Image();
  const url = URL.createObjectURL(file);
  try {
    image.src = url;
    await image.decode();
    let scale = Math.min(1, 2000 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) throw new Error("此瀏覽器無法處理圖片");

    for (let attempt = 0; attempt < 6; attempt++) {
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const optimized = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/webp", 0.86));
      if (optimized && optimized.size <= HOME_NOTICE_UPLOAD_BYTES) {
        return await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error("圖片讀取失敗"));
          reader.readAsDataURL(optimized);
        });
      }
      scale *= 0.75;
    }
    throw new Error("最佳化後的圖片仍超過 2 MB，請換一張圖片");
  } finally {
    URL.revokeObjectURL(url);
  }
}
