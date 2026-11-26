import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';

const schema = z.object({
  title: z.string(),
  date: z.union([z.string(), z.date()]).transform(value => value instanceof Date ? value.toISOString() : value),
  lastmod: z.union([z.string(), z.date()]).optional(),
  summary: z.string().default(''),
  tags: z.array(z.string()).default([]),
  draft: z.boolean().default(false),
  images: z.array(z.string()).default([]),
  authors: z.array(z.string()).default(['default']),
  heading: z.string().optional(),
  type: z.string().optional(),
  layout: z.string().optional(),
}).refine(data => data.draft || Number.isFinite(Date.parse(data.date)), {
  message: 'Published entries must have a valid date', path: ['date'],
});

const collection = (name: string) => defineCollection({
  loader: glob({
    base: `../data/${name}`,
    pattern: '**/*.{md,mdx}',
    // Preserve legacy filename case and nested paths, rather than slugifying them.
    generateId: ({ entry }) => entry.replace(/\\/g, '/').replace(/\.(md|mdx)$/i, ''),
  }),
  schema,
});

const pages = (name: string) => defineCollection({
  loader: glob({ base: `../data/${name}`, pattern: '**/*.mdx' }),
  schema: z.object({ title: z.string().optional(), name: z.string().optional(), description: z.string().optional(), avatar: z.string().optional() }),
});
export const collections = { blog: collection('blog'), snippets: collection('snippets'), authors: pages('authors'), pages: pages('pages') };
