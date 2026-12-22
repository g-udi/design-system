import assert from 'node:assert/strict';
import test from 'node:test';
import { loadComponent, renderComponent } from '../../../support/renderComponent.js';

const table = new URL('../../../../src/components/core/DataTable/DataTable.jsx', import.meta.url);
const rows = Array.from({ length: 12 }, (_, index) => ({ id: String(index), title: `Record ${index}` }));
const base = { rows, columns: [{ key: 'title', header: 'Title' }], selectable: true, pageSize: 5 };
const selectionOf = (ids) => Object.fromEntries(ids.map((id) => [id, true]));
const header = (html) => html.match(/<button[^>]*aria-label="Select all"[^>]*>/)?.[0] ?? '';

test('the header checkbox selects every row, not the page, and says so', async () => {
  const all = await renderComponent(table, { ...base, pagination: true, defaultSelection: selectionOf(rows.map((row) => row.id)) });
  assert.match(header(all), /aria-checked="true"/, 'every row selected checks the header on a paged table');
  assert.doesNotMatch(all, /Select this page/);
  const firstPage = await renderComponent(table, { ...base, pagination: true, defaultSelection: selectionOf(['0', '1', '2', '3', '4']) });
  assert.match(header(firstPage), /aria-checked="mixed"/, 'a fully ticked page is only part of the table');
  assert.match(firstPage, /5 selected/);
  const none = await renderComponent(table, { ...base, pagination: true });
  assert.match(header(none), /aria-checked="false"/);
});

test('select all toggles every given row and keeps other selections', async () => {
  const { selectionState, toggleRowsSelection } = await loadComponent(new URL('../../../../src/components/core/DataTable/tableSelection.js', import.meta.url));
  const ids = ['a', 'b', 'c'];
  assert.equal(selectionState({}, ids), 'none');
  assert.equal(selectionState({ a: true }, ids), 'some');
  assert.equal(selectionState({ a: true, b: true, c: true, z: true }, ids), 'all');
  assert.equal(selectionState({ a: false }, ids), 'none', 'a false entry is not selected');
  assert.equal(selectionState({}, []), 'none', 'an empty table is never all selected');
  assert.deepEqual(toggleRowsSelection({ z: true }, ids, true), { z: true, a: true, b: true, c: true });
  assert.deepEqual(toggleRowsSelection({ z: true, a: true, b: true, c: true }, ids, false), { z: true });
});

test('a paged table always offers Show all, and showing all renders every row', async () => {
  const paged = await renderComponent(table, { ...base, pagination: true });
  assert.equal(paged.match(/data-row-id=/g)?.length, 5);
  assert.match(paged, /<button[^>]*>(?:(?!<\/button>).)*Show all<\/button>/s);
  const all = await renderComponent(table, { ...base, pagination: true, defaultShowAll: true });
  assert.equal(all.match(/data-row-id=/g)?.length, 12, 'show all lists every row');
  assert.match(all, /Show pages/);
  assert.match(all, /12 records/);
  assert.doesNotMatch(all, /aria-label="Next"/, 'no pager while every row shows');
  const controlled = await renderComponent(table, { ...base, pagination: true, showAll: true, labels: { showAll: 'Tout afficher', showPages: 'Par pages' } });
  assert.equal(controlled.match(/data-row-id=/g)?.length, 12);
  assert.match(controlled, /Par pages/);
});

test('manual sorting keeps the host order and still marks the sorted column', async () => {
  const html = await renderComponent(table, {
    rows: [{ id: 'a', title: 'Alpha' }, { id: 'c', title: 'Charlie' }, { id: 'b', title: 'Bravo' }],
    columns: [{ key: 'title', header: 'Title' }],
    sortable: true,
    manualSorting: true,
    sorting: [{ id: 'title', desc: false }]
  });
  const order = [...html.matchAll(/data-row-id="(\w)"/g)].map((match) => match[1]);
  assert.deepEqual(order, ['a', 'c', 'b'], 'rows stay in the order the host sent');
  assert.match(html, /aria-sort="ascending"/);
});

test('canSelectRow leaves some rows out of selection and out of Select all', async () => {
  const html = await renderComponent(table, {
    ...base,
    canSelectRow: (row) => row.id !== '3',
    defaultSelection: selectionOf(rows.map((row) => row.id).filter((id) => id !== '3'))
  });
  assert.match(header(html), /aria-checked="true"/, 'every selectable row selected checks the header');
  assert.match(html, /<button[^>]*aria-label="Select row 3"[^>]*disabled=""|<button[^>]*disabled=""[^>]*aria-label="Select row 3"/);
  assert.match(html, /11 selected/);
});

test('a column states which direction its first click sorts', async () => {
  const { tableColumnDefinitions } = await loadComponent(new URL('../../../../src/components/core/DataTable/tableColumns.js', import.meta.url));
  const [name, size, plain] = tableColumnDefinitions(
    [
      { key: 'name', header: 'Name', sortDescFirst: false },
      { key: 'size', header: 'Size', sortDescFirst: true },
      { key: 'plain', header: 'Plain' }
    ],
    true
  );
  assert.equal(name.sortDescFirst, false, 'ascending first even when the first rows are empty');
  assert.equal(size.sortDescFirst, true);
  assert.equal(plain.sortDescFirst, undefined, 'otherwise the engine infers it from the values');
  assert.equal(name.enableSorting, true);
});

test('a host that selects beyond the loaded rows states the one count shown', async () => {
  const html = await renderComponent(table, { ...base, defaultSelection: selectionOf(['0', '1']), selectedCount: 254 });
  assert.match(html, /254 selected/);
  assert.doesNotMatch(html, /\b2 selected/);
});
