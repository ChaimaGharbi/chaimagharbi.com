# chaimagharbi.com

My personal site: projects, work, writing. Built with [Astro](https://astro.build), deployed to GitHub Pages on every push to `main`.

## Run it on my laptop

```bash
npm install
npm run dev        # http://localhost:4321, reloads when I save a file
npm run build      # the real site, in dist/
```

## Where things are

| I want to... | File |
|---|---|
| change a project | `src/content/projects/<name>.md` (front matter = the row on the home page, body = the project page) |
| add a post | new file in `src/content/writing/`, with `draft: false` when it is ready |
| update the terminal lines | `src/data/terminal.json` (only real lines from the VM logs) |
| change colours or fonts | `src/styles/global.css` (the variables at the top) |
| change the home page text | `src/pages/index.astro` |
| replace a CV | `public/cv/` (keep the same file names) |

The "writing" link and section only appear once one post has `draft: false`.
