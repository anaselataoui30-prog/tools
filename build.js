#!/usr/bin/env node
/**
 * Tools site builder — no dependencies, just Node.js.
 *
 * Scans /tools, where every sub-folder with an index.html is one tool,
 * and generates:
 *   - index.html   (static homepage with every tool linked — good for SEO)
 *   - tools.json   (machine-readable list of tools)
 *   - sitemap.xml  (so Google finds every tool page)
 *   - robots.txt
 *
 * Usage:  node build.js
 *         SITE_URL=https://yoursite.com node build.js
 */

const fs = require('fs');
const path = require('path');

// ---------- CONFIG: edit these ----------
const CONFIG = {
  siteUrl: process.env.SITE_URL || 'https://example.com', // your real domain, no trailing slash
  siteName: 'Free Online Tools',
  siteDescription: 'Fast, free, no-signup online tools that run right in your browser.',
  toolsDir: 'tools',
  template: 'index.template.html',
  defaultCategory: 'Other',
};
// ----------------------------------------

const ROOT = __dirname;
const siteUrl = CONFIG.siteUrl.replace(/\/+$/, '');

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

function decodeEntities(s) {
  return s
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}

// "word-counter" -> "Word Counter"
function nameFromFolder(folder) {
  return folder
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

// Pull <meta name="description"> out of a tool's own index.html as a fallback.
function descriptionFromHtml(html) {
  const tag = html.match(/<meta[^>]+name\s*=\s*["']description["'][^>]*>/i);
  if (!tag) return '';
  const content = tag[0].match(/content\s*=\s*"([^"]*)"|content\s*=\s*'([^']*)'/i);
  return content ? decodeEntities((content[1] ?? content[2]).trim()) : '';
}

function readTools() {
  const toolsPath = path.join(ROOT, CONFIG.toolsDir);
  if (!fs.existsSync(toolsPath)) {
    fs.mkdirSync(toolsPath, { recursive: true });
    console.warn(`Created empty "${CONFIG.toolsDir}/" folder — add tool folders to it.`);
    return [];
  }

  const tools = [];
  const folders = fs.readdirSync(toolsPath, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith('.') && !d.name.startsWith('_'));

  for (const dir of folders) {
    const folder = dir.name;
    const toolDir = path.join(toolsPath, folder);
    const indexFile = path.join(toolDir, 'index.html');

    if (!fs.existsSync(indexFile)) {
      console.warn(`  skip  ${folder}/ (no index.html)`);
      continue;
    }
    if (!/^[a-z0-9-]+$/.test(folder)) {
      console.warn(`  note  ${folder}/ — lowercase-with-hyphens folder names make better URLs`);
    }

    // Optional tool.json overrides: { name, description, category, keywords, hidden }
    let meta = {};
    const metaFile = path.join(toolDir, 'tool.json');
    if (fs.existsSync(metaFile)) {
      try {
        meta = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
      } catch (e) {
        console.warn(`  warn  ${folder}/tool.json is not valid JSON — ignoring it (${e.message})`);
      }
    }
    if (meta.hidden) {
      console.log(`  hide  ${folder}/`);
      continue;
    }

    const html = fs.readFileSync(indexFile, 'utf8');
    const tool = {
      slug: folder,
      name: meta.name || nameFromFolder(folder),
      description: meta.description || descriptionFromHtml(html) || '',
      category: meta.category || CONFIG.defaultCategory,
      keywords: Array.isArray(meta.keywords) ? meta.keywords : [],
      url: `${CONFIG.toolsDir}/${encodeURIComponent(folder)}/`,
    };
    if (!tool.description) {
      console.warn(`  warn  ${folder}/ has no description — add one for SEO`);
    }
    tools.push(tool);
    console.log(`  ok    ${folder}/ → "${tool.name}"`);
  }

  return tools.sort((a, b) => a.name.localeCompare(b.name));
}

function renderCards(tools) {
  return tools.map((t) => {
    const search = [t.name, t.description, t.category, ...t.keywords].join(' ').toLowerCase();
    return `      <a class="card" href="${esc(t.url)}" data-category="${esc(t.category)}" data-search="${esc(search)}">
        <h2>${esc(t.name)}</h2>
        ${t.description ? `<p>${esc(t.description)}</p>` : ''}
        <span class="tag">${esc(t.category)}</span>
      </a>`;
  }).join('\n');
}

function renderCategoryButtons(tools) {
  const counts = {};
  for (const t of tools) counts[t.category] = (counts[t.category] || 0) + 1;
  const cats = Object.keys(counts).sort((a, b) => a.localeCompare(b));
  if (cats.length < 2) return ''; // no point in filters with one category
  return [
    `<button class="chip active" data-category="all">All <span>${tools.length}</span></button>`,
    ...cats.map((c) => `<button class="chip" data-category="${esc(c)}">${esc(c)} <span>${counts[c]}</span></button>`),
  ].join('\n        ');
}

function renderJsonLd(tools) {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: CONFIG.siteName,
    itemListElement: tools.map((t, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: t.name,
      url: `${siteUrl}/${t.url}`,
    })),
  };
  // Escape "<" so a tool description can never close the script tag.
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

function build() {
  console.log(`Building ${CONFIG.siteName} (${siteUrl})\n`);
  const tools = readTools();

  const templatePath = path.join(ROOT, CONFIG.template);
  if (!fs.existsSync(templatePath)) {
    console.error(`Missing ${CONFIG.template}`);
    process.exit(1);
  }

  const replacements = {
    '{{SITE_NAME}}': esc(CONFIG.siteName),
    '{{SITE_DESCRIPTION}}': esc(CONFIG.siteDescription),
    '{{SITE_URL}}': esc(siteUrl),
    '{{TOOL_COUNT}}': String(tools.length),
    '{{CATEGORY_BUTTONS}}': renderCategoryButtons(tools),
    '{{TOOL_CARDS}}': renderCards(tools),
    '{{JSON_LD}}': renderJsonLd(tools),
    '{{YEAR}}': String(new Date().getFullYear()),
  };
  let page = fs.readFileSync(templatePath, 'utf8');
  for (const [key, value] of Object.entries(replacements)) {
    page = page.split(key).join(value);
  }
  fs.writeFileSync(path.join(ROOT, 'index.html'), page);

  fs.writeFileSync(path.join(ROOT, 'tools.json'), JSON.stringify(tools, null, 2) + '\n');

  const urls = [`${siteUrl}/`, ...tools.map((t) => `${siteUrl}/${t.url}`)];
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${esc(u)}</loc></url>`).join('\n')}
</urlset>
`;
  fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), sitemap);

  fs.writeFileSync(path.join(ROOT, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`);

  console.log(`\nDone: ${tools.length} tool(s) → index.html, tools.json, sitemap.xml, robots.txt`);
  if (siteUrl === 'https://example.com') {
    console.warn('Reminder: set your real domain (SITE_URL or CONFIG.siteUrl) before going live.');
  }
}

build();
