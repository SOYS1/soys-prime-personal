import { getCollection, type CollectionEntry } from 'astro:content';
import { withBase } from './paths';
import { readingMinutes } from './reading-time';
import { buildTagSlugMap, tagSlug } from './tags';


type Entry = CollectionEntry<'posts'> | CollectionEntry<'notes'>;

export type EntryView = {
  id: string;
  kind: 'post' | 'note';
  collection: 'posts' | 'notes';
  title: string;
  description: string;
  href: string;
  created: Date;
  tags: string[];
  type: string;
  maturity: string;
  minutes: number;
};

export type TagView = {
  tag: string;
  slug: string;
  count: number;
  latest: Date;
  sample: EntryView;
  href: string;
};

function normalize(entry: Entry): EntryView {
  return {
    id: entry.id,
    kind: entry.collection === 'posts' ? 'post' : 'note',
    collection: entry.collection,
    title: entry.data.title,
    description: entry.data.description ?? '',
    href: withBase(entry.collection === 'posts' ? `/posts/${entry.id}/` : `/notes/${entry.id}/`),
    created: entry.data.created,
    tags: [...new Set((entry.data.tags ?? []).map((tag) => tag.trim()).filter(Boolean))],
    type: entry.data.type ?? entry.collection,
    maturity: entry.data.maturity ?? 'seed',
    minutes: readingMinutes(entry.body ?? ''),
  };
}

export async function getPublishedPosts(): Promise<EntryView[]> {
  const entries = await getCollection('posts');
  return entries
    .filter((entry) => entry.data.status === 'published')
    .map(normalize)
    .sort((a, b) => b.created.getTime() - a.created.getTime());
}

export async function getPublishedNotes(): Promise<EntryView[]> {
  const entries = await getCollection('notes');
  return entries
    .filter((entry) => entry.data.status === 'published')
    .map(normalize)
    .sort((a, b) => b.created.getTime() - a.created.getTime());
}

export async function getAllEntries(): Promise<EntryView[]> {
  const [posts, notes] = await Promise.all([getPublishedPosts(), getPublishedNotes()]);
  return [...posts, ...notes].sort((a, b) => b.created.getTime() - a.created.getTime());
}

export async function getGlobalTagSlugMap(): Promise<Map<string, string>> {
  const entries = await getAllEntries();
  return buildTagSlugMap([...new Set(entries.flatMap((entry) => entry.tags))]);
}

export function getTagStats(entries: EntryView[]): TagView[] {
  const map = new Map<string, EntryView[]>();
  for (const entry of entries) {
    for (const tag of entry.tags) {
      map.set(tag, [...(map.get(tag) ?? []), entry]);
    }
  }
  const slugMap = buildTagSlugMap([...map.keys()]);
  return [...map.entries()]
    .map(([tag, items]) => {
      const slug = slugMap.get(tag) ?? tagSlug(tag);
      return {
        tag,
        slug,
        count: items.length,
        latest: items[0].created,
        sample: items[0],
        href: withBase(`/tags/${encodeURIComponent(slug)}/`),
      };
    })
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

export function groupByMonth(entries: EntryView[]): { label: string; entries: EntryView[] }[] {
  const map = new Map<string, EntryView[]>();
  for (const entry of entries) {
    const label = `${entry.created.getUTCFullYear()}-${String(entry.created.getUTCMonth() + 1).padStart(2, '0')}`;
    map.set(label, [...(map.get(label) ?? []), entry]);
  }
  return [...map.entries()].map(([label, items]) => ({ label, entries: items }));
}

export function getRelated(current: EntryView, entries: EntryView[], limit = 3): EntryView[] {
  return entries
    .filter((entry) => entry.href !== current.href)
    .map((entry) => ({
      entry,
      score: entry.tags.filter((tag) => current.tags.includes(tag)).length,
    }))
    .sort((a, b) => b.score - a.score || b.entry.created.getTime() - a.entry.created.getTime())
    .slice(0, limit)
    .map((item) => item.entry);
}

export function totalMinutes(entries: EntryView[]): number {
  return entries.reduce((sum, entry) => sum + entry.minutes, 0);
}

export function formatDate(date: Date): string {
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10);
}
