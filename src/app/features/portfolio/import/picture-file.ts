/** Long enough to read small print; a phone's photo is about twice this. */
const LONGEST_SIDE = 2400;
const PICTURE_NAME = /\.(png|jpe?g|webp|heic|heif|gif|bmp|avif)$/i;

/**
 * A picture drawn again, smaller when it is large: this leaves out what a camera writes into a photo, such as the place where it
 * was taken. A PNG stays a PNG, everything else becomes a JPEG. A file that is no picture, or one that this browser cannot
 * open, comes back as it is.
 */
export async function preparePicture(file: File): Promise<File> {
  if (!file.type.startsWith('image/') && !PICTURE_NAME.test(file.name)) {
    return file;
  }
  let picture: ImageBitmap;
  try {
    picture = await createImageBitmap(file);
  } catch {
    return file;
  }
  const scale = Math.min(1, LONGEST_SIDE / Math.max(picture.width, picture.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(picture.width * scale);
  canvas.height = Math.round(picture.height * scale);
  canvas.getContext('2d')?.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  const type = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.9));
  return blob ? new File([blob], file.name, { type }) : file;
}
