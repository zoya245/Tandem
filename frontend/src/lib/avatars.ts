export const AVATAR_PRESETS = [
  {
    id: 'aurora',
    label: 'Aurora',
    background: 'linear-gradient(135deg, #0f766e 0%, #2dd4bf 100%)',
    color: '#ecfeff',
  },
  {
    id: 'sunset',
    label: 'Sunset',
    background: 'linear-gradient(135deg, #9a3412 0%, #fb923c 100%)',
    color: '#fff7ed',
  },
  {
    id: 'ocean',
    label: 'Ocean',
    background: 'linear-gradient(135deg, #1e3a8a 0%, #38bdf8 100%)',
    color: '#f0f9ff',
  },
  {
    id: 'forest',
    label: 'Forest',
    background: 'linear-gradient(135deg, #14532d 0%, #4ade80 100%)',
    color: '#f0fdf4',
  },
  {
    id: 'lavender',
    label: 'Lavender',
    background: 'linear-gradient(135deg, #581c87 0%, #c084fc 100%)',
    color: '#faf5ff',
  },
  {
    id: 'coral',
    label: 'Coral',
    background: 'linear-gradient(135deg, #9f1239 0%, #fb7185 100%)',
    color: '#fff1f2',
  },
  {
    id: 'slate',
    label: 'Slate',
    background: 'linear-gradient(135deg, #1e293b 0%, #64748b 100%)',
    color: '#f8fafc',
  },
  {
    id: 'citrus',
    label: 'Citrus',
    background: 'linear-gradient(135deg, #854d0e 0%, #facc15 100%)',
    color: '#fefce8',
  },
] as const;

export type AvatarPresetId = (typeof AVATAR_PRESETS)[number]['id'];

export function avatarPresetStyle(preset?: string | null) {
  return AVATAR_PRESETS.find((item) => item.id === preset) ?? null;
}

export async function prepareAvatarFile(file: File): Promise<Blob> {
  if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)) {
    throw new Error('Choose a PNG, JPEG, WebP, or GIF image');
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error('Choose an image smaller than 12 MB');
  }
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error('That image could not be read. Try another file.');
  }
  try {
    const size = 384;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Image editing is not supported in this browser');
    const side = Math.min(bitmap.width, bitmap.height);
    context.drawImage(
      bitmap,
      (bitmap.width - side) / 2,
      (bitmap.height - side) / 2,
      side,
      side,
      0,
      0,
      size,
      size,
    );
    const webp = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/webp', 0.86),
    );
    if (webp) return webp;
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('Could not process the image'))),
        'image/jpeg',
        0.86,
      ),
    );
  } finally {
    bitmap.close();
  }
}
