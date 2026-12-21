import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadComponent, renderComponent } from '../../../support/renderComponent.js';

test('ToggleGroup preserves its server-rendered public contract', async () => {
  const html = await renderComponent(
    new URL('../../../../src/components/core/ToggleGroup/ToggleGroup.jsx', import.meta.url),
    {
      label: 'View',
      defaultValue: 'list',
      options: [
        { value: 'list', label: 'List' },
        { value: 'grid', label: 'Grid', disabled: true }
      ]
    }
  );
  assert.match(html, /aria-label="View"/);
  assert.match(html, /data-state="on"/);
  assert.match(html, /disabled=""/);
});

// House rule: no focus ring or outline in any state; keyboard focus is a fill.
// Only an unselected item takes the focus fill, so a focused selected item
// keeps its pressed fill and never reads as "not selected".
function assertFocusByFill(classAttr) {
  const classes = classAttr.split(/\s+/);
  assert.ok(classes.includes('outline-none'), classAttr);
  assert.ok(classes.includes('data-[state=off]:focus-visible:bg-ui-muted'), classAttr);
  assert.ok(!classes.includes('focus-visible:bg-ui-muted'), classAttr);
  assert.ok(!classes.some((c) => /(^|:)focus(-visible)?:(ring|outline|border)/.test(c)), classAttr);
}

test('ToggleGroup items mark keyboard focus by fill, never a ring', async () => {
  const html = await renderComponent(
    new URL('../../../../src/components/core/ToggleGroup/ToggleGroup.jsx', import.meta.url),
    {
      label: 'View',
      defaultValue: 'list',
      className: 'caller-root',
      options: [
        { value: 'list', label: 'List' },
        { value: 'grid', label: 'Grid' }
      ]
    }
  );
  const items = [...html.matchAll(/<button[^>]*class="([^"]*)"/g)].map((m) => m[1]);
  assert.equal(items.length, 2);
  items.forEach(assertFocusByFill);
});

test('Toggle marks keyboard focus by fill and keeps caller classes', async () => {
  const { Toggle } = await loadComponent(
    new URL('../../../../src/components/core/ToggleGroup/Toggle.jsx', import.meta.url)
  );
  const html = renderToStaticMarkup(createElement(Toggle, { 'aria-label': 'Bold', className: 'caller-class' }));
  const classAttr = html.match(/class="([^"]*)"/)[1];
  assertFocusByFill(classAttr);
  assert.ok(classAttr.split(/\s+/).includes('caller-class'));
});

test('toggle styles carry no focus ring or focus border', () => {
  const css = readFileSync(
    new URL('../../../../src/components/core/ToggleGroup/ToggleGroup.css', import.meta.url),
    'utf8'
  );
  assert.doesNotMatch(css, /focus(-visible)?:(ring|outline|border)/);
});
