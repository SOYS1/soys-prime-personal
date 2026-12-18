const SAFE_TAG_RE = /^[\p{L}\p{N}._~@+&-]+(?: [\p{L}\p{N}._~@+&-]+)*$/u;
const WINDOWS_RESERVED = /^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³]|conin\$|conout\$)(\..*)?$/i;

function hashTag(tag: string): string {
  let hash = 2166136261;
  for (let i = 0; i < tag.length; i++) {
    hash ^= tag.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function baseTagSlug(tag: string): string {
  const original = String(tag ?? '');
  const raw = original.trim();
  const rawChars = Array.from(raw);
  const rawNfkc = raw.normalize('NFKC');
  const isSimpleSafe = raw.length > 0
    && raw === original
    && rawChars.length <= 48
    && SAFE_TAG_RE.test(raw)
    && raw === raw.toLowerCase()
    && raw === raw.normalize('NFC')
    && !raw.startsWith('.')
    && !/\s/.test(raw)
    && !WINDOWS_RESERVED.test(raw)
    && !WINDOWS_RESERVED.test(rawNfkc)
    && !raw.endsWith('.');
  if (isSimpleSafe) return raw;
  const normalized = original.normalize('NFKC');
  let cleaned = normalized
    .replace(/[^\p{L}\p{N}._~@+&-]+/gu, '-')
    .replace(/^[-. ]+|[-. ]+$/g, '');
  const reservedStem = /^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³]|conin\$|conout\$)(?:\.|$)/i.test(cleaned);
  if (reservedStem) cleaned = cleaned.replace(/\./g, '-');
  const base = Array.from(cleaned).slice(0, 48).join('') || 'tag';
  return `${base}-${hashTag(original)}`;
}

export function tagSlug(tag: string): string {
  return baseTagSlug(tag);
}

export function buildTagSlugMap(tags: string[]): Map<string, string> {
  const unique = [...new Set(tags)];
  const base = new Map(unique.map((tag) => [tag, baseTagSlug(tag)] as const));
  const groups = new Map<string, string[]>();
  for (const [tag, slug] of base) {
    const key = slug.toLowerCase();
    const list = groups.get(key);
    if (list) list.push(tag);
    else groups.set(key, [tag]);
  }
  const result = new Map<string, string>();
  for (const [tag, slug] of base) {
    const group = groups.get(slug.toLowerCase()) ?? [tag];
    result.set(tag, group.length > 1 ? `${slug}-${hashTag(tag)}` : slug);
  }
  const seen = new Set<string>();
  for (const [tag, slug] of result) {
    let candidate = slug;
    let n = 0;
    while (seen.has(candidate.toLowerCase())) candidate = `${slug}-${(++n).toString(36)}`;
    seen.add(candidate.toLowerCase());
    result.set(tag, candidate);
  }
  return result;
}
