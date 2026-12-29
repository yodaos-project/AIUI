import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { fromMarkdown } from 'mdast-util-from-markdown';

function* walk(node) {
  yield node;
  for (const child of node.children ?? []) {
    yield* walk(child);
  }
}

function* linkDestinations(markdown) {
  const nodes = [...walk(fromMarkdown(markdown))];
  const references = new Set(nodes.filter(node => node.type === 'linkReference').map(node => node.identifier));

  for (const node of nodes) {
    if (node.type === 'link') {
      yield node;
    } else if (node.type === 'definition' && references.delete(node.identifier)) {
      // Report the destination at its definition, including when several links share it.
      yield node;
    }
  }
}

// Only published pages use the site's router. Each locale has its own TOC.
function documentationRoutes(files) {
  const bySource = new Map();
  for (const locale of ['', '.en-US']) {
    const toc = `documentation/toc${locale}.json`;
    if (!files.has(toc)) continue;
    const routes = new Set();
    const markdown = path => `documentation/${path.replace(/(?:\.en-US)?\.md$/, '')}${locale}.md`;

    for (const section of JSON.parse(readFileSync(toc, 'utf8'))) {
      const root = section.slug || section.id;
      routes.add(root);
      function visit(node, parentRoute, parentPath) {
        const route = `${parentRoute}/${node.slug || node.id}`;
        const path = `${parentPath}/${node.id}`;
        routes.add(route);
        // A flattened URL is valid only when the TOC declares that alias.
        if (node.docId) routes.add(`${root}/${node.docId}`);

        const explicit = node.sourcePath || node.docPath;
        const source = markdown(explicit || (node.children || node.hasIndex ? path + '/index' : path));
        if (files.has(source)) {
          bySource.set(source, routes);
        } else if (!explicit && !node.children && node.docId) {
          // Some nested entries have a section-level source, e.g. 3-api/storage-api.md.
          bySource.set(markdown(`${section.id}/${node.docId}`), routes);
        }
        for (const child of node.children ?? []) visit(child, route, path);
      }
      for (const node of section.children) visit(node, root, section.id);
    }
  }
  return bySource;
}

function checkDestination(source, url, files, directories, routes) {
  const [pathname] = url.split(/[?#]/, 1);
  if (!pathname || /^(?:[a-z][a-z\d+.-]*:)/i.test(pathname)) return;

  let decodedPath;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch {
    return;
  }

  if (pathname.startsWith('/')) {
    if (!routes || !/^\/aiui\//i.test(pathname)) return;
    const route = decodedPath.slice('/aiui/'.length).replace(/\/$/, '');
    // Leave non-documentation destinations such as /AIUI/editor alone.
    if (routes.has(route.split('/')[0]) && !routes.has(route)) {
      return 'does not match a documentation route or docId in the TOC';
    }
    return;
  }

  const sourceDirectory = posix.dirname(source);
  const target = posix.join(sourceDirectory, decodedPath);
  if (files.has(target) || directories.has(target.replace(/\/$/, ''))) return;

  if (!decodedPath.endsWith('/') && !decodedPath.endsWith('.md') &&
      files.has(posix.join(sourceDirectory, decodedPath + '.md'))) {
    const replacement = pathname + '.md' + url.slice(pathname.length);
    return `should be ${JSON.stringify(replacement)}`;
  }

  return 'does not point to a tracked file or directory';
}

const trackedPaths = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' });
const files = new Set(trackedPaths.split('\0').filter(Boolean));
const routesBySource = documentationRoutes(files);
const directories = new Set(['.']);
for (const file of files) {
  let directory = posix.dirname(file);
  while (!directories.has(directory)) {
    directories.add(directory);
    directory = posix.dirname(directory);
  }
}

for (const file of files) {
  if (!file.endsWith('.md')) continue;
  for (const { url, position } of linkDestinations(readFileSync(file, 'utf8'))) {
    const problem = checkDestination(file, url, files, directories, routesBySource.get(file));
    if (problem) {
      console.error(`${file}:${position.start.line}: ${JSON.stringify(url)} ${problem}`);
      process.exitCode = 1;
    }
  }
}
