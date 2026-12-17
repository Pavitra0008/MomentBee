export function mergeGalleryItems<T extends { id: string }>(current: T[], incoming: T[]): T[] {
  const ids = new Set(current.map(item => item.id));
  const result = [...current];
  for (const item of incoming) {
    if (ids.has(item.id)) continue;
    ids.add(item.id);
    result.push(item);
  }
  return result;
}
