import { defineCollection, z } from "astro:content";
import { glob } from "astro/loaders";

// one markdown file per project: the home page lists them by `order`
const projects = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/projects" }),
  schema: z.object({
    title: z.string(),
    summary: z.string(),        // one line on the home page
    stat: z.string(),           // the big number
    statLabel: z.string(),      // what the number means
    tools: z.array(z.string()),
    order: z.number(),
    page: z.boolean().default(true),   // false = no page of its own, the row is not a link
    repo: z.string().optional(),
  }),
});

// one markdown file per post; draft: true keeps it off the site
const writing = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/writing" }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    description: z.string(),
    tags: z.array(z.string()).default([]),
    draft: z.boolean().default(false),
  }),
});

export const collections = { projects, writing };
