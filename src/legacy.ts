import { Directory, File, Paths } from 'expo-file-system';

// Read-only import for installations that used JSON before SQLite.
export function readAll() {
  const dir = new Directory(Paths.document, 'visits');
  if (!dir.exists) return [];
  return dir.list().flatMap((file) => {
    if (!(file instanceof File) || !file.name.endsWith('.json')) return [];
    try {
      return [file.textSync()];
    } catch {
      return [null];
    }
  });
}
