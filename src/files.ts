export type Attachment = { name: string; type: "image" | "text"; data: string };
export async function readFile(file: File): Promise<Attachment> {
  const name = file.name;
  if (file.size > 10 * 1024 ** 2) throw Error("Choose files under 10 MiB.");
  if (/\.(txt|md|csv|json|py|js|ts)$/i.test(name)) {
    if (file.size > 32000)
      throw Error("Text files must fit in 8,000 characters.");
    const data = new TextDecoder("utf-8", { fatal: true }).decode(
      await file.arrayBuffer(),
    );
    if (!data.trim() || data.includes("\0") || data.length > 8000)
      throw Error("Attach 1–8,000 characters of UTF-8 text.");
    return { name, type: "text", data };
  }
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    throw Error("Use PNG, JPEG, WebP or a supported text file.");
  const img = new Image();
  const url = URL.createObjectURL(file);
  try {
    img.src = url;
    await img.decode();
    const c = document.createElement("canvas");
    const ratio = Math.min(
      1,
      1280 / Math.max(img.naturalWidth, img.naturalHeight),
    );
    c.width = Math.max(1, Math.round(img.naturalWidth * ratio));
    c.height = Math.max(1, Math.round(img.naturalHeight * ratio));
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    const data = c.toDataURL("image/jpeg", 0.8).split(",")[1];
    if (data.length > 900000)
      throw Error("Image is too detailed. Crop it and retry.");
    return { name, type: "image", data };
  } finally {
    URL.revokeObjectURL(url);
  }
}
