import assert from 'node:assert/strict';
import test from 'node:test';
import { loadComponent } from '../../../support/renderComponent.js';
const { createFilterGroup, createFilterQuery, createFilterRule, moveFilterNodeTo, removeFilterNode, flattenFilterRules } = await loadComponent(new URL('../../../../src/components/core/FilterBar/filterQuery.jsx', import.meta.url));

test('moving nested filters cannot create cycles or mutate the previous query', () => {
  const rule = createFilterRule({ id: 'status', path: ['status'], operator: 'is', value: 'active' });
  const group = createFilterGroup({ id: 'team', rules: [rule] });
  const query = createFilterQuery([group]);
  assert.equal(moveFilterNodeTo(query, 'team', 'team', 0), query);
  const moved = moveFilterNodeTo(query, 'status', 'root', 1);
  assert.equal(query.rules[0].rules.length, 1);
  assert.equal(moved.rules[1].id, 'status');
  assert.deepEqual(flattenFilterRules(removeFilterNode(moved, 'status')), []);
});

const { buildFilterIndex, computeFilterSchemaSignature } = await loadComponent(new URL('../../../../src/components/core/FilterBar/filterModel.jsx', import.meta.url));

test('prepared filter metadata updates without requiring a structural schema change', () => {
  const initial = [{ id: 'status', options: [{ value: 'ready', label: 'Ready', disabled: false }], operators: [{ value: 'is', label: 'is' }], loadOptions: () => 'old' }];
  const replacement = [{ ...initial[0], options: [{ value: 'ready', label: 'Ready', disabled: true }], operators: [{ value: 'is', label: 'matches' }], loadOptions: () => 'new' }];
  assert.equal(computeFilterSchemaSignature(initial), computeFilterSchemaSignature(replacement));
  const first = buildFilterIndex(initial);
  assert.equal(buildFilterIndex(initial, first), first, 'unchanged prepared fields retain their index');
  const next = buildFilterIndex(replacement, first);
  assert.notEqual(next, first);
  assert.equal(next.byPath.get('status'), replacement[0]);
  assert.equal(next.byPath.get('status').options[0].disabled, true);
  assert.equal(next.byPath.get('status').operators[0].label, 'matches');
  assert.equal(next.byPath.get('status').loadOptions(), 'new');
});

const { filterFocusAfterField, getAutoFilterOperator, resolveFilterOperators } = await loadComponent(new URL('../../../../src/components/core/FilterBar/filterOperators.jsx', import.meta.url));

test('a new rule settles its operator only from a declared default or a single choice', () => {
  const operator = (field) => getAutoFilterOperator(field, resolveFilterOperators(field))?.value ?? null;
  assert.equal(operator({ id: 'id', type: 'text', defaultOperator: 'is' }), 'is');
  assert.equal(operator({ id: 'id', operators: [{ value: 'matches', label: 'matches' }] }), 'matches');
  assert.equal(operator({ id: 'id', operators: [{ value: 'a', label: 'a' }, { value: 'b', label: 'b', hidden: true }] }), 'a');
  assert.equal(operator({ id: 'id', type: 'select' }), null, 'several operators and no default keep the operator step');
  assert.equal(operator({ id: 'id', type: 'select', defaultOperator: 'unknown' }), null);
  assert.deepEqual(filterFocusAfterField('r', null), { id: 'r', segment: 'operator', autoOpen: true });
  assert.deepEqual(filterFocusAfterField('r', { value: 'is', arity: 'one' }), { id: 'r', segment: 'value', autoOpen: true });
  assert.deepEqual(filterFocusAfterField('r', { value: 'empty', arity: 'none' }), { id: 'r', segment: 'operator', autoOpen: false });
});

test('filter popovers and their actions show keyboard focus by fill and accept classes', async () => {
  const { readFile } = await import('node:fs/promises');
  const read = (path) => readFile(new URL(`../../../../src/components/core/FilterBar/${path}`, import.meta.url), 'utf8');
  const [css, chip, filters] = await Promise.all([read('FilterBar.css'), read('components/FiltersChip.jsx'), read('Filters.jsx')]);
  const outside = css.replace(/@media \(forced-colors: active\) \{[\s\S]*?\}\s*\}/, '');
  const fill = [...outside.matchAll(/([^{}]*\.ds-filter-fill-focus[^{]*)\{([^}]*)\}/g)];
  assert.ok(fill.length >= 3);
  for (const [, selector, body] of fill) {
    assert.doesNotMatch(body, /outline:(?!\s*none)|box-shadow:(?!\s*none)/, selector.trim());
  }
  assert.ok(fill.some(([, selector, body]) => /:focus-visible/.test(selector) && /background-color: var\(--ds-color-surface-muted\)/.test(body)));
  for (const prop of ['valuePopoverClassName', 'operatorPopoverClassName']) {
    assert.match(filters, new RegExp(`^  ${prop},$`, 'm'), prop);
    assert.match(chip, new RegExp(`FILTER_FILL_FOCUS_CLASS,\\s*actions\\.${prop},\\s*className`), prop);
  }
});
