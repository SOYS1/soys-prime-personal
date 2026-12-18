const SAFE_TAG_RE = /^[\p{L}\p{N}._~@+&-]+(?: [\p{L}\p{N}._~@+&-]+)*$/u;
const WINDOWS_RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

function hashTag(tag: string): string {
  let hash = 2166136261;
  for (let i = 0; i < tag.length; i++) {
    hash ^= tag.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

export function tagSlug(tag: string): string {
  const raw = String(tag ?? '').trim();
  if (raw && SAFE_TAG_RE.test(raw) && !WINDOWS_RESERVED.test(raw) && !raw.endsWith('.')) {
    return raw;
  }
  const base = raw
    .normalize('NFKC')
    .replace(/[^\p{L}\p{N}._~@+&-]+/gu, '-')
    .replace(/^[-. ]+|[-. ]+$/g, '')
    .slice(0, 48) || 'tag';
  return `${base}-${hashTag(raw)}`;
}
