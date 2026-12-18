import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const noteSchema = z.object({
  title: z.string(),
  description: z.string().optional(),
  status: z.enum(['draft', 'published', 'archived']).default('published'),
  created: z.coerce.date(),
  tags: z.array(z.string()).default([]).transform((tags) => [...new Set(tags.map((tag) => tag.trim()).filter(Boolean))]),
  maturity: z.enum(['seed', 'growing', 'evergreen']).default('seed'),
  aliases: z.array(z.string()).default([]),
  type: z.enum(['note', 'post', 'journal', 'index', 'guide']).default('note'),
  lang: z.string().default('zh'),
});

const notes = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './content/notes' }),
  schema: noteSchema,
});

const posts = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './content/posts' }),
  schema: noteSchema,
});

export const collections = { notes, posts };
