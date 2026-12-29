import { project } from './config.mjs';
import { classify } from './policy.mjs';

// Only reviewed, explicitly named summaries can be shared. Never follow Markdown links.
export const referenceLimit = 24000;
export function referencesFor(paths, rules = project) {
  const table = rules.references === undefined ? {} : rules.references;
  if (!table || typeof table !== 'object' || Array.isArray(table)) throw new Error('Invalid references');
  const selected = [];
  for (const [doc, targets] of Object.entries(table)) {
    if (!/^docs\/(?:project|reports|decisions|contracts)\/[A-Za-z0-9_-]+\.md$/.test(doc) ||
        classify(doc, 'A', rules, new Set()) !== 'review' ||
        rules.appendOnly.some(root => doc.startsWith(root)) ||
        !Array.isArray(targets) || !targets.length || targets.some(t =>
          typeof t !== 'string' || !/^[\w-][\w./-]*$/.test(t) || t.includes('..') || t.includes('//'))) {
      throw new Error('검토 대상 문서와 적용 경로를 확인하세요. ' + doc);
    }
    if (targets.some(target => paths.some(path => target.endsWith('/') ? path.startsWith(target) : path === target))) {
      selected.push(doc);
    }
  }
  return selected;
}

export function checkReferences(refs) {
  let bytes = 0;
  for (const [path, text] of Object.entries(refs)) {
    if (typeof text !== 'string' || !text.trim() || text.includes('\0')) throw new Error('참고 문서 누락 ' + path);
    bytes += Buffer.byteLength(text);
  }
  if (bytes > referenceLimit) throw new Error('참고 문서 용량 초과');
}
