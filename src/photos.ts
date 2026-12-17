import * as FS from 'expo-file-system/legacy';

function folder() {
  if (!FS.documentDirectory) throw new Error('Photo directory unavailable.');
  return FS.documentDirectory + 'visit-photos/';
}

export function photoUri(name: string) {
  return folder() + name;
}

export async function copyPhoto(id: string, uri: string) {
  const dir = folder();
  if (!(await FS.getInfoAsync(dir)).exists) {
    await FS.makeDirectoryAsync(dir, { intermediates: true });
  }
  const extension =
    uri.split(/[?#]/)[0].match(/\.[a-z0-9]{2,5}$/i)?.[0] ?? '.jpg';
  const name = id + '-' + Date.now() + extension;
  const to = photoUri(name);
  // Android content providers don't always expose the original byte count.
  const source = uri.startsWith('file:') ? await FS.getInfoAsync(uri) : null;
  if (source && !source.exists)
    throw new Error('Please select the photo again.');
  try {
    await FS.copyAsync({ from: uri, to });
    const saved = await FS.getInfoAsync(to);
    if (
      !saved.exists ||
      saved.isDirectory ||
      !(saved.size > 0) ||
      (source?.exists && source.size > 0 && saved.size !== source.size)
    ) {
      throw new Error(
        'Photo copy was incomplete. Please select the photo again.'
      );
    }
    return name;
  } catch (error) {
    await removePhoto(name);
    throw error;
  }
}

export async function removePhoto(name: string) {
  try {
    await FS.deleteAsync(photoUri(name), { idempotent: true });
  } catch (error) {
    console.warn('Could not remove unfinished photo', error);
  }
}
