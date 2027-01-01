export async function workspaceImage(file: File): Promise<string> {
  if (file.size > 1024 * 1024) throw new Error('Choose a PNG smaller than 1 MB.');
  const header = new DataView(await file.slice(0, 24).arrayBuffer());
  if (header.byteLength < 24 || header.getUint32(0) !== 0x89504e47 ||
      header.getUint32(4) !== 0x0d0a1a0a || header.getUint32(12) !== 0x49484452)
    throw new Error('Choose a valid PNG image.');
  const width = header.getUint32(16), height = header.getUint32(20);
  if (!width || !height || width > 2048 || height > 2048)
    throw new Error('Choose an image up to 2048 × 2048 pixels.');
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 96;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Image preview is unavailable.');
    const scale = Math.min(96 / bitmap.width, 96 / bitmap.height);
    const w = bitmap.width * scale, h = bitmap.height * scale;
    context.drawImage(bitmap, (96 - w)/2, (96 - h)/2, w, h);
    return canvas.toDataURL('image/png');
  } finally { bitmap.close(); }
}
