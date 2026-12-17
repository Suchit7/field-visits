import { Directory, File, Paths } from 'expo-file-system';

export function photoUri(name: string) {
  return new File(Paths.document, 'visit-photos', name).uri;
}

export async function copyPhoto(id: string, uri: string) {
  const dir = new Directory(Paths.document, 'visit-photos');
  dir.create({ idempotent: true });
  const source = new File(uri);
  const name = id + (source.extension || '.jpg');
  const target = new File(dir, name);
  // Android content providers may not expose the original byte count.
  const expected = uri.startsWith('file:') ? source.size : 0;
  try {
    await source.copy(target);
    if (
      !target.exists ||
      !target.size ||
      (expected > 0 && target.size !== expected)
    ) {
      throw new Error(
        'Photo copy was incomplete. Please select the photo again.'
      );
    }
    return name;
  } catch (error) {
    removePhoto(name);
    throw error;
  }
}

export function removePhoto(name: string) {
  try {
    const photo = new File(photoUri(name));
    if (photo.exists) photo.delete();
  } catch (error) {
    console.warn('Could not remove unfinished photo', error);
  }
}
