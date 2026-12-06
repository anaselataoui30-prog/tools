# Tools Site

## Folder layout

```
build.js
index.template.html
.github/workflows/deploy.yml
tools/
  word-counter/
    index.html      ← required
    tool.json       ← optional
  qr-code-generator/
    index.html
```

Every folder in `tools/` with an `index.html` becomes a tool. The folder name becomes the display name (`word-counter` → "Word Counter"). Folders starting with `_` or `.` are ignored, which is handy for drafts.

## Optional `tool.json`

```json
{
  "name": "Word & Character Counter",
  "description": "Count words, characters and reading time instantly.",
  "category": "Text",
  "keywords": ["letters", "essay", "length"],
  "hidden": false
}
```

Without it, the description is taken from the tool's `<meta name="description">`, and the category defaults to "Other". Category filter buttons appear once you have 2+ categories.

## Build

```
node build.js
```

This generates `index.html`, `tools.json`, `sitemap.xml` and `robots.txt`. Set your real domain in `CONFIG.siteUrl` at the top of `build.js`, or run `SITE_URL=https://yoursite.com node build.js`.

## Deploy (free)

**GitHub Pages:** put `deploy.yml` in `.github/workflows/`, then go to Settings → Pages → Source → "GitHub Actions". Each push rebuilds and deploys.

**Cloudflare Pages:** connect the repo, set the build command to `node build.js` and the output directory to `/`.

After it's live, submit `sitemap.xml` in Google Search Console.

## SEO checklist for each tool page

- A unique `<title>`, like "Word Counter – Free Online Tool"
- A `<meta name="description">`
- A short "How to use" paragraph and an FAQ under the tool
- A link back to the homepage
