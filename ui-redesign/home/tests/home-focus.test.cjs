const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('home brand, tabs and mode cards have visible keyboard focus indicators', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'home.css'), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)];

  function declarations(selector) {
    return rules
      .filter(([, selectors]) => selectors.split(',').some(s => s.trim() === selector))
      .map(([, , body]) => body)
      .join(';');
  }

  for (const selector of ['.home-brand:focus-visible', '.home-tabs a:focus-visible']) {
    const style = declarations(selector);
    assert.match(style, /(?:^|;)\s*outline\s*:\s*3px\s+solid\s+var\(--ink\)\s*(?:;|$)/, selector);
    assert.match(style, /(?:^|;)\s*outline-offset\s*:\s*3px\s*(?:;|$)/, selector);
  }

  const frame = declarations('.door:focus-visible::after');
  assert.match(frame, /(?:^|;)\s*content\s*:\s*(?:""|'')\s*(?:;|$)/);
  assert.match(frame, /(?:^|;)\s*position\s*:\s*absolute\s*(?:;|$)/);
  assert.match(frame, /(?:^|;)\s*inset\s*:\s*0\s*(?:;|$)/);
  assert.match(frame, /(?:^|;)\s*border\s*:\s*3px\s+solid\s+var\(--accent\)\s*(?:;|$)/);
});
