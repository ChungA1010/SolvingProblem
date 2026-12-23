import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { project } from './config.mjs';

const matches = (path, rule) => rule.endsWith('/') ? path.startsWith(rule) || path === rule.slice(0, -1) : path === rule;
export function classify(path, status, rules, existing) {
  if (/(^|\/)\.env(?:\.|$)/i.test(path) && !/\/?\.env\.example$/i.test(path)) return 'deny';
  if (rules.protected.some(rule => matches(path, rule))) return 'deny';
  for (const root of rules.appendOnly) {
    if (!matches(path, root)) continue;
    const [id, ...rest] = path.slice(root.length).split('/');
    return status === 'A' && id && rest.length && !existing.has(root + id) ? 'review' : 'deny';
  }
  return rules.review.some(rule => matches(path, rule)) ? 'review' : 'allow';
}

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
export function changes(base, staged) {
  if (!/^[0-9a-f]{40}$/.test(base)) throw new Error('Full base SHA required');
  // Renaming out of a restricted directory must include a deletion at the source.
  const fields = git('diff', '--no-renames', '--name-status', '-z', ...(staged ? ['--cached'] : []),
    base, ...(staged ? [] : ['HEAD']), '--').split('\0');
  fields.pop();
  const existing = new Set();
  for (const root of project.appendOnly) {
    const paths = git('ls-tree', '-rz', '--name-only', base, '--', ':(literal)' + root.slice(0, -1)).split('\0');
    for (const path of paths.filter(Boolean)) existing.add(root + path.slice(root.length).split('/')[0]);
  }
  const report = { deny: [], review: [], allow: [] };
  for (let i = 0; i < fields.length; i += 2) {
    const path = fields[i + 1];
    report[classify(path, fields[i], project, existing)].push(path);
  }
  return report;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [op, sha] = process.argv.slice(2);
  if (!['--staged', '--base'].includes(op)) throw new Error('Use --staged or --base <full commit SHA>');
  const report = changes(op === '--staged' ? git('rev-parse', 'HEAD').trim() : sha, op === '--staged');
  for (const key of ['review', 'deny']) {
    if (!report[key].length) continue;
    const label = key === 'deny' ? '보호 경로 변경 금지' : '사람의 검토 필요';
    console.log('::' + (key === 'deny' ? 'error' : 'warning') + '::' + label + ' (' + report[key].length + ')');
    for (const path of report[key]) console.log('  ' + JSON.stringify(path));
  }
  console.log('일반 변경 ' + report.allow.length + '건');
  if (report.deny.length) process.exitCode = 1;
}
