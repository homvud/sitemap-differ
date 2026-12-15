import test from 'node:test';
import assert from 'node:assert/strict';
import { diffSitemaps, parseSitemap } from '../src/sitemap.ts';
import { buildReport } from '../src/cli.ts';

const OLD_XML = `<urlset xmlns='http://www.sitemaps.org/schemas/sitemap/0.9'>
  <url><loc>https://shop.test/</loc><lastmod>2024-01-01</lastmod></url>
  <url><loc>https://shop.test/old</loc><priority>0.4</priority></url>
  <url><loc>https://shop.test/keep</loc></url>
</urlset>`;

const NEW_XML = `<urlset xmlns='http://www.sitemaps.org/schemas/sitemap/0.9'>
  <url><loc>https://shop.test/</loc><lastmod>2024-01-02</lastmod></url>
  <url><loc>https://shop.test/keep</loc></url>
  <url><loc>https://shop.test/new</loc><changefreq>weekly</changefreq></url>
</urlset>`;

test('parseSitemap reads locations and optional tags', () => {
  const entries = parseSitemap(OLD_XML);
  assert.equal(entries.length, 3);
  assert.equal(entries[0].loc, 'https://shop.test/');
  assert.equal(entries[0].lastmod, '2024-01-01');
  assert.equal(entries[1].priority, '0.4');
});

test('parseSitemap decodes CDATA and entities', () => {
  const xml = `<urlset><url><loc><![CDATA[https://shop.test/a?x=1&y=2]]></loc></url></urlset>`;
  const entries = parseSitemap(xml);
  assert.equal(entries[0].loc, 'https://shop.test/a?x=1&y=2');
});

test('parseSitemap rejects non sitemap input', () => {
  assert.throws(() => parseSitemap('<html></html>'), /does not look like a sitemap/);
});

test('diffSitemaps finds added and removed URLs', () => {
  const diff = diffSitemaps(parseSitemap(OLD_XML), parseSitemap(NEW_XML));
  assert.deepEqual(diff.added.map((entry) => entry.loc), ['https://shop.test/new']);
  assert.deepEqual(diff.removed.map((entry) => entry.loc), ['https://shop.test/old']);
  assert.deepEqual(diff.unchanged.map((entry) => entry.loc), ['https://shop.test/', 'https://shop.test/keep']);
});

test('buildReport formats text and JSON output', () => {
  const diff = diffSitemaps(parseSitemap(OLD_XML), parseSitemap(NEW_XML));
  const text = buildReport(diff, { json: false, showUnchanged: false });
  assert.ok(text.includes('added (1)'));
  assert.ok(text.includes('https://shop.test/new'));
  assert.ok(text.includes('removed (1)'));
  const json = buildReport(diff, { json: true, showUnchanged: true });
  const parsed = JSON.parse(json) as { added: string[]; removed: string[]; unchanged: string[] };
  assert.deepEqual(parsed.added, ['https://shop.test/new']);
  assert.deepEqual(parsed.removed, ['https://shop.test/old']);
  assert.equal(parsed.unchanged.length, 2);
});
