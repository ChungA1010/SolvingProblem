import { readFileSync } from 'node:fs';

export function validate(project) {
  if (typeof project.repository !== 'string' ||
      !/^[A-Za-z0-9][A-Za-z0-9-]*\/[A-Za-z0-9_.-]+$/.test(project.repository) ||
      ['.', '..'].includes(project.repository.split('/')[1])) throw new Error('Expected owner/repo');
  if ('teamRoster' in project && (!Number.isSafeInteger(project.teamRoster) || project.teamRoster < 1)) {
    throw new Error('Expected team roster comment ID');
  }
  for (const key of ['protected', 'appendOnly', 'review']) {
    if (!Array.isArray(project[key]) || project[key].some(p =>
      typeof p !== 'string' || !p.trim() || p.startsWith('/') || /[\\*\r\n]/.test(p) ||
      /(^|\/)\.{1,2}(\/|$)/.test(p) || (key === 'appendOnly' && !p.endsWith('/')))) {
      throw new Error('Invalid project.json paths in ' + key);
    }
  }
  return project;
}

export const project = validate(JSON.parse(readFileSync(new URL('project.json', import.meta.url), 'utf8')));
export const repo = project.repository;
export const agents = ['codex', 'claude', 'agy', 'kiro'];

export function verifyOrigin(origin) {
  const normalized = origin.trim().replace(/^(?:https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)/i, '');
  if (normalized === origin.trim() || normalized.replace(/\.git\/?$|\/$/i, '').toLowerCase() !== repo.toLowerCase()) {
    throw new Error('origin이 ' + repo + '와 다릅니다. 저장소를 확인하세요.');
  }
}
