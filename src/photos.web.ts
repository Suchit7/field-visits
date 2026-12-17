export const photoUri = (uri: string) => uri;
export function copyPhoto(id: string, uri: string) {
  if (!uri.startsWith('data:image/')) throw new Error('Missing photo');
  return uri;
}
export function removePhoto(name: string) {}
