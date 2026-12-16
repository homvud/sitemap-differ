import { readFile } from 'node:fs/promises';

export type UrlRecord = {
  loc: string;
  lastmod?: string;
  changefreq?: string;
  priority?: string;
};

export type SitemapDiff = {
  added: UrlRecord[];
  removed: UrlRecord[];
  unchanged: UrlRecord[];
};

function urlBlocks(xml: string): string[] {
  const blocks: string[] = [];
  let cursor = 0;
  while (cursor < xml.length) {
    const start = xml.indexOf('<url', cursor);
    if (start < 0) break;
    const next = xml[start + 4];
    const spaced = next === '>' || next === ' ' || next === '\t' || next === '\n' || next === '\r';
    if (!spaced) {
      cursor = start + 4;
      continue;
    }
    const openEnd = xml.indexOf('>', start);
    if (openEnd < 0) break;
    const close = xml.indexOf('</url>', openEnd);
    if (close < 0) break;
    blocks.push(xml.slice(openEnd + 1, close));
    cursor = close + 6;
  }
  return blocks;
}

function decodeXml(value: string): string {
  const text = value.split('<![CDATA[').join('').split(']]>').join('');
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, String.fromCharCode(34))
    .replace(/&apos;/g, String.fromCharCode(39))
    .replace(/&amp;/g, '&');
}

function tagText(block: string, tag: string): string | undefined {
  const open = block.indexOf(`<${tag}`);
  if (open < 0) return undefined;
  const openEnd = block.indexOf('>', open);
  if (openEnd < 0) return undefined;
  const close = block.indexOf(`</${tag}>`, openEnd);
  if (close < 0) return undefined;
  const text = decodeXml(block.slice(openEnd + 1, close).trim());
  return text.length > 0 ? text : undefined;
}

export function parseSitemap(xml: string): UrlRecord[] {
  if (!xml.includes('<urlset') && !xml.includes('<sitemapindex')) {
    throw new Error('input does not look like a sitemap');
  }
  const records: UrlRecord[] = [];
  for (const block of urlBlocks(xml)) {
    const loc = tagText(block, 'loc');
    if (!loc) continue;
    const record: UrlRecord = { loc };
    const lastmod = tagText(block, 'lastmod');
    const changefreq = tagText(block, 'changefreq');
    const priority = tagText(block, 'priority');
    if (lastmod) record.lastmod = lastmod;
    if (changefreq) record.changefreq = changefreq;
    if (priority) record.priority = priority;
    records.push(record);
  }
  return records;
}

export async function loadSitemap(input: string): Promise<UrlRecord[]> {
  if (/^https?:\/\//i.test(input)) {
    const response = await fetch(input, {
      headers: { 'user-agent': 'sitemap-differ/0.1' },
    });
    if (!response.ok) {
      throw new Error(`could not fetch ${input}: HTTP ${response.status}`);
    }
    return parseSitemap(await response.text());
  }
  return parseSitemap(await readFile(input, 'utf8'));
}

function byLoc(a: UrlRecord, b: UrlRecord): number {
  return a.loc.localeCompare(b.loc);
}

export function diffSitemaps(oldEntries: UrlRecord[], newEntries: UrlRecord[]): SitemapDiff {
  const oldMap = new Map(oldEntries.map((entry) => [entry.loc, entry]));
  const newMap = new Map(newEntries.map((entry) => [entry.loc, entry]));
  const added: UrlRecord[] = [];
  const removed: UrlRecord[] = [];
  const unchanged: UrlRecord[] = [];

  for (const [loc, entry] of newMap) {
    if (!oldMap.has(loc)) added.push(entry);
    else unchanged.push(entry);
  }
  for (const [loc, entry] of oldMap) {
    if (!newMap.has(loc)) removed.push(entry);
  }

  added.sort(byLoc);
  removed.sort(byLoc);
  unchanged.sort(byLoc);
  return { added, removed, unchanged };
}
