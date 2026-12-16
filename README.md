# sitemap-differ

Compare two `sitemap.xml` files and print the URLs that were added or removed. It works with local files and public sitemap URLs, so you can check a deploy before and after it goes live.

## Quick start

Run the command directly with Node 22. There are no npm packages to install.

```sh
node --experimental-strip-types src/cli.ts old.xml new.xml
```

A small sitemap diff looks like this:

```text
added (2)
  https://shop.test/guides/shipping
  https://shop.test/guides/returns
removed (1)
  https://shop.test/old-landing-page
```

Exit code `1` means at least one URL was added or removed. Exit code `0` means the two sitemaps matched. Exit code `2` means the command could not read or parse a sitemap.

## How it works

The parser reads `<url>` blocks from a sitemap and keeps the `<loc>` value. It also preserves `lastmod`, `changefreq`, and `priority` when those tags are present. The diff compares the two sets by `loc` only.

You can pass a local path or an `http`/`https` URL:

```sh
node --experimental-strip-types src/cli.ts \
  https://shop.test/sitemap-before.xml \
  https://shop.test/sitemap.xml
```

Remote sitemaps are fetched with the built-in Node `fetch` API. The command sends a simple user agent and stops on non-2xx responses.

## Options

| Option | What it does |
| --- | --- |
| `--json` | Print added, removed, and optional unchanged URLs as JSON. |
| `--show-unchanged` | Include URLs that exist in both sitemaps. |
| `-h`, `--help` | Print usage text. |

JSON output uses arrays of URL strings:

```sh
node --experimental-strip-types src/cli.ts --json old.xml new.xml
```

## Project layout

- `src/sitemap.ts` reads sitemap XML and builds the diff.
- `src/cli.ts` handles arguments, output, and exit codes.
- `tests/sitemap.test.ts` covers parsing, diffing, and report formatting.

## Development and tests

```sh
npm test
npm run check
```

`npm test` uses the built-in `node:test` runner. `npm run check` runs Node's syntax check over the TypeScript files. No build step is needed because Node strips the type annotations at runtime.

## Limitations

This is a small XML reader, not a full XML parser. It expects ordinary sitemap `<urlset>` or `<sitemapindex>` files and does not follow nested sitemap indexes. It compares URLs by exact string match, so a trailing slash or a changed protocol counts as a different URL.
