const pictures = new Map<string, Promise<HTMLImageElement | null>>();

export function loadPicture(url: string): Promise<HTMLImageElement | null> {
  let pending = pictures.get(url);
  if (!pending) {
    const image = new Image();
    image.src = url;
    pending = image.decode().then(
      () => image,
      () => null,
    );
    pictures.set(url, pending);
  }
  return pending;
}
