// Static contract for the mode picker. The browser checks cover computed visibility and clicks.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PAGES } = require('../tools/site-files.cjs');

const html = fs.readFileSync(path.join(__dirname, '..', PAGES.index), 'utf8');
const factory = './' + PAGES.game + '#new-workshop';
// The expert console replaces the single-wafer landing page only on the site that registers it.
const lab = './' + (PAGES.expert ?? PAGES['lab-3d']);
const processLab = './' + PAGES['process-lab'];

// Track only the containers used by the home template. Ignore parked ancestors, including the
// separate mobile navigation. An SVG <use href> inside a card is never a navigation target.
function routes(source) {
  const links = { factory: [], lab: [], process: [] };
  const stack = [{}];
  const cleaned = source.replace(/<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
  const markup = cleaned.match(/<section\b[^>]*\sid=["']page-home["'][^>]*>[\s\S]*?<\/section>/i)?.[0];
  assert.ok(markup, 'home section is missing');
  for (const [, end, name, attrs] of markup.matchAll(/<(\/?)(section|div|header|nav|a)\b([^>]*)>/gi)) {
    if (end) { stack.pop(); continue; }
    const parent = stack.at(-1);
    const tag = name.toLowerCase();
    const attr = key => attrs.match(new RegExp(`\\s${key}\\s*=\\s*(["'])(.*?)\\1`, 'i'))?.[2];
    const classes = (attr('class') || '').split(/\s+/);
    const hidden = parent.hidden || /\s(?:hidden|inert|data-parked)(?=\s|=|$)/i.test(attrs)
      || attr('aria-hidden') === 'true' || classes.includes('hidden');
    const state = { ...parent, hidden };
    if (classes.includes('doors')) state.cards = true;
    if (tag === 'nav' && classes.includes('home-tabs')) state.tabs = true;
    stack.push(state);
    if (tag !== 'a' || hidden) continue;
    const href = attr('href');
    if (parent.cards && classes.includes('door')) {
      if (classes.includes('door-factory')) links.factory.push(href);
      if (classes.includes('door-lab')) links.lab.push(href);
    }
    if (parent.tabs && href !== '#home') links.process.push(href);
  }
  return links;
}

function checkHome(source) {
  const actual = routes(source);
  assert.deepEqual(actual.factory, [factory], 'factory card must start a fresh workshop');
  assert.deepEqual(actual.lab, [lab], 'learning lab card must open its registered page');
  assert.deepEqual(actual.process, [processLab], 'process lab must be a home tab');
}

test('the two home cards and the process tab each have one destination', () => {
  checkHome(html);
});

test('dropping the new-workshop fragment or switching destinations breaks the contract', () => {
  assert.throws(() => checkHome(html.replaceAll(factory, './' + PAGES.game)), /factory card/);
  assert.throws(() => checkHome(html.replaceAll(lab, processLab)), /learning lab card/);
  assert.throws(() => checkHome(html.replaceAll(processLab, lab)), /home tab/);
});

test('parked menus, hidden cards and commented links cannot stand in for visible entries', () => {
  const parked = '<nav hidden data-parked><a href="' + lab + '">Lab</a></nav>';
  assert.throws(() => checkHome(parked + html.replace('class="doors"', 'class="doors" hidden')), /factory card/);
  assert.throws(() => checkHome(html.replace('class="door door-lab"', 'class="door door-lab" data-parked')), /learning lab card/);
  assert.throws(() => checkHome(html.replace(/<nav class="home-tabs"[\s\S]*?<\/nav>/, '<!-- $& -->')), /home tab/);
});
