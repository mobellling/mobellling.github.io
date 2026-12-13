import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';

const metadataDefinition = () =>
  z
    .object({
      title: z.string().optional(),
      ignoreTitleTemplate: z.boolean().optional(),

      canonical: z.url().optional(),

      robots: z
        .object({
          index: z.boolean().optional(),
          follow: z.boolean().optional(),
        })
        .optional(),

      description: z.string().optional(),

      openGraph: z
        .object({
          url: z.string().optional(),
          siteName: z.string().optional(),
          images: z
            .array(
              z.object({
                url: z.string(),
                width: z.number().optional(),
                height: z.number().optional(),
              })
            )
            .optional(),
          locale: z.string().optional(),
          type: z.string().optional(),
        })
        .optional(),

      twitter: z
        .object({
          handle: z.string().optional(),
          site: z.string().optional(),
          cardType: z.string().optional(),
        })
        .optional(),
    })
    .optional();

const postCollection = defineCollection({
  loader: glob({ pattern: ['*.md', '*.mdx'], base: 'src/data/post' }),
  schema: z.object({
    chapters: z.boolean().optional(),
    publishDate: z.date().optional(),
    updateDate: z.date().optional(),
    draft: z.boolean().optional(),

    title: z.string(),
    excerpt: z.string().optional(),
    image: z.string().optional(),
    /** Alternative text for the cover image. Leave empty for decorative stock photos. */
    imageAlt: z.string().optional(),
    // Horizontal and vertical focal points for thumbnail frames.
    imagePosition: z
      .string()
      .trim()
      .regex(
        /^(?:100|[0-9]{1,2}(?:\.\d+)?)% +(?:100|[0-9]{1,2}(?:\.\d+)?)%$/,
        'Use two percentages from 0% to 100%, e.g. 50% 10%'
      )
      .optional(),
    imageFit: z.enum(['cover', 'contain']).optional(),

    category: z.string().optional(),
    tags: z.array(z.string()).optional(),
    author: z.string().optional(),

    metadata: metadataDefinition(),
  }),
});

const momentCollection = defineCollection({
  loader: glob({ pattern: '*.md', base: 'src/data/moments' }),
  schema: z.object({
    date: z.date(),
    /** Public paths (`/images/...`) or absolute URLs, rendered in order. */
    images: z.array(z.string()).default([]),
    draft: z.boolean().optional(),
  }),
});

export const collections = {
  post: postCollection,
  moments: momentCollection,
};
