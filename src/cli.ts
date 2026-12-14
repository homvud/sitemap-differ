#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { diffSitemaps, loadSitemap } from './sitemap.ts';
import type { SitemapDiff, UrlRecord } from './sitemap.ts';

const USAGE = `Usage: smdiff [options] <old.xml|url> <new.xml|url>

Options:
  --json            print machine-readable JSON
  --show-unchanged  include URLs present in both sitemaps
  -h, --help        show this message
`;

function list(label: string, entries: UrlRecord[]): string[] {
  if (entries.length === 0) return [];
  return [`${label} (${entries.length})`, ...entries.map((entry) => `  ${entry.loc}`)];
}

export function buildReport(
  diff: SitemapDiff,
  options: { json: boolean; showUnchanged: boolean },
): string {
  if (options.json) {
    const payload = {
      added: diff.added.map((entry) => entry.loc),
      removed: diff.removed.map((entry) => entry.loc),
      unchanged: options.showUnchanged ? diff.unchanged.map((entry) => entry.loc) : undefined,
    };
    return JSON.stringify(payload, null, 2);
  }

  const lines: string[] = [];
  lines.push(...list('added', diff.added));
  lines.push(...list('removed', diff.removed));
  if (options.showUnchanged) lines.push(...list('unchanged', diff.unchanged));
  if (lines.length === 0) lines.push('no URL changes');
  return lines.join('\n');
}

export async function main(argv: string[] = process.argv.slice(2)): Promise<number> {
  const parsed = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      json: { type: 'boolean', default: false },
      'show-unchanged': { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });

  if (parsed.values.help) {
    process.stdout.write(USAGE);
    return 0;
  }
  if (parsed.positionals.length !== 2) {
    process.stderr.write(USAGE);
    return 2;
  }

  try {
    const [oldSource, newSource] = parsed.positionals;
    const oldEntries = await loadSitemap(oldSource);
    const newEntries = await loadSitemap(newSource);
    const diff = diffSitemaps(oldEntries, newEntries);
    const report = buildReport(diff, {
      json: parsed.values.json,
      showUnchanged: parsed.values['show-unchanged'],
    });
    process.stdout.write(`${report}\n`);
    return diff.added.length + diff.removed.length > 0 ? 1 : 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`smdiff: ${message}\n`);
    return 2;
  }
}

const entryPoint = process.argv[1];
if (entryPoint && import.meta.url === pathToFileURL(entryPoint).href) {
  main().then((code) => {
    process.exitCode = code;
  });
}
