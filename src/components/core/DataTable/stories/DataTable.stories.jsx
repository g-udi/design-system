import { useEffect, useRef, useState } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { createComponentDocsPage, getComponentDocs } from '../../../../docs/components/ComponentDocs';
import { docsArgTypes } from '../../../../docs/components/docsContract';
import { playgroundSource } from '../../../../docs/components/previewSource';
import Checkbox from '../../Checkbox';
import Pill from '../../Pill';
import DataTable from '../DataTable';
import CodeBlock from '../../CodeBlock';
import { publicSource } from '../../../../docs/components/PatternStoryHelpers.jsx';
import { ArticleLibrary, Person, Status, archiveLabel, library, libraryColumns, number, people, sum } from './fixtures/ArticleLibrary.jsx';
import librarySource from './fixtures/ArticleLibrary.jsx?raw';

const docs = getComponentDocs('Core/DataTable');
const caption = 'Article library';
const bodyRows = (canvasElement) => [...canvasElement.querySelector('tbody').rows].filter((row) => row.classList.contains('ds-table-row'));

// Pinning and page-sticky headers deliberately release on narrow screens. Exercise both layouts without changing the preview's final viewport.
async function verifyWideAndPhone(verify) {
  if (import.meta.env.MODE !== 'test') return verify(window.innerWidth < 640);
  const { page } = await import('vitest/browser');
  const previous = { width: window.innerWidth, height: window.innerHeight };
  try {
    for (const width of [1440, 320]) {
      await page.viewport(width, previous.height);
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      await verify(width === 320);
    }
  } finally {
    await page.viewport(previous.width, previous.height);
  }
}

export default {
  title: 'Core/Data Display/DataTable',
  id: 'core-datatable',
  component: DataTable,
  tags: ['autodocs'],
  argTypes: docsArgTypes(docs, {
    searchable: 'boolean',
    sortable: 'boolean',
    multiSort: 'boolean',
    selectable: 'boolean',
    columnVisibility: 'boolean',
    pagination: 'boolean',
    pageSize: 'number',
    density: ['compact', 'normal', 'comfortable'],
    striped: 'boolean',
    footer: 'boolean',
    stickyHeader: [false, 'container', 'page'],
    maxHeight: ['none', '20rem', '28rem'],
    exportable: 'boolean',
    loading: 'boolean',
    refreshing: 'boolean',
    error: 'text'
  }),
  parameters: {
    docs: {
      description: { component: docs.description },
      page: createComponentDocsPage(docs, { primaryStory: () => Playground })
    }
  }
};

export const Playground = {
  args: {
    caption,
    searchable: true,
    sortable: true,
    multiSort: false,
    selectable: true,
    columnVisibility: true,
    pagination: true,
    pageSize: 5,
    density: 'normal',
    striped: false,
    footer: true,
    stickyHeader: false,
    maxHeight: 'none',
    exportable: false,
    loading: false,
    refreshing: false,
    error: '',
    onArchive: fn(),
    onDuplicate: fn(),
    onRetry: fn()
  },
  argTypes: { caption: { table: { disable: true } } },
  parameters: {
    docs: {
      description: {
        story: 'An article library with statuses, right-aligned figures, a totals footer, expandable excerpts and a row menu (open it from the overflow button, a right-click or Shift+F10). Each control adds or restyles a tool: search with a live count, sortable headers (`multiSort` adds Shift-click sorting by more columns), selection with a bulk action, column visibility, pages, density, stripes, a sticky header in its own scroll region (`maxHeight`) or under the page chrome, and a built-in CSV export. `loading`, `refreshing` and `error` show the request states.'
      },
      source: playgroundSource('ArticleLibrary', {
        before: `${publicSource(librarySource, new URL('./fixtures/ArticleLibrary.jsx', import.meta.url))}\n\n`
      })
    }
  },
  render: (args) => <ArticleLibrary {...args} />,
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const page = within(canvasElement.ownerDocument.body);
    const table = canvas.getByRole('table');
    const region = canvas.getByRole('region', { name: `${args.caption} scrollable table` });
    await expect(region).toHaveAttribute('tabindex', '0');
    await expect(region).toHaveAccessibleDescription('Scroll horizontally to see all columns.');
    await expect(table).toHaveAccessibleName(args.caption);
    canvas.getAllByRole('columnheader').forEach((header) => expect(header).toHaveAttribute('scope', 'col'));

    if (args.loading) {
      await expect(within(table).getByRole('status')).toHaveTextContent('Loading records…');
      return;
    }
    if (args.error) {
      await expect(canvas.getByRole('alert')).toHaveTextContent(args.error);
      await userEvent.click(canvas.getByRole('button', { name: 'Try again' }));
      await expect(args.onRetry).toHaveBeenCalledOnce();
      return;
    }
    if (args.refreshing) await expect(canvas.getByText('Updating…')).toBeVisible();
    if (args.exportable) await expect(canvas.getByRole('button', { name: 'Export CSV' })).toBeVisible();

    const visible = Math.min(args.pagination ? args.pageSize : library.length, library.length);
    await expect(bodyRows(canvasElement)).toHaveLength(visible);
    if (args.footer) await expect(table.tFoot).toHaveTextContent(`${library.length} records`);
    if (args.pagination && args.pageSize < library.length) {
      await expect(canvas.getByText(`Showing 1–${args.pageSize} of ${library.length}`)).toBeVisible();
      await userEvent.click(canvas.getByRole('button', { name: 'Next' }));
      await expect(table).toHaveTextContent(library[args.pageSize].title);
      await userEvent.click(canvas.getByRole('button', { name: 'Previous' }));
      await userEvent.click(canvas.getByRole('button', { name: 'Show all' }));
      await expect(bodyRows(canvasElement)).toHaveLength(library.length);
      await expect(canvas.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
      await userEvent.click(canvas.getByRole('button', { name: 'Show pages' }));
      await expect(bodyRows(canvasElement)).toHaveLength(visible);
    }
    if (args.searchable) {
      const search = canvas.getByRole('searchbox');
      await userEvent.type(search, 'knowledge');
      await expect(bodyRows(canvasElement)).toHaveLength(1);
      await expect(canvas.getByText(`1 / ${library.length}`)).toBeVisible();
      await userEvent.clear(search);
    }
    if (args.sortable) {
      await userEvent.click(canvas.getByRole('button', { name: 'Words' }));
      await expect(canvas.getByRole('columnheader', { name: 'Words' })).toHaveAttribute('aria-sort', 'descending');
      await userEvent.click(canvas.getByRole('button', { name: 'Words' }));
      await userEvent.click(canvas.getByRole('button', { name: 'Words' }));
    }
    const firstId = library[0].id;
    await userEvent.click(canvas.getByRole('button', { name: `Details for ${firstId}` }));
    await expect(canvas.getByText(library[0].excerpt)).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: `Details for ${firstId}` }));
    await userEvent.click(canvas.getByRole('button', { name: `Actions for ${firstId}` }));
    await userEvent.click(await page.findByRole('menuitem', { name: 'Duplicate' }));
    await expect(args.onDuplicate).toHaveBeenCalledWith(firstId);
    if (args.selectable) {
      // Select all covers every row, including those on other pages.
      await userEvent.click(canvas.getByRole('checkbox', { name: 'Select all' }));
      await expect(canvas.getByText(`${library.length} selected`)).toBeVisible();
      await expect(canvas.getByRole('checkbox', { name: 'Select all' })).toHaveAttribute('aria-checked', 'true');
      await userEvent.click(canvas.getByRole('button', { name: archiveLabel(library.length) }));
      await expect(args.onArchive).toHaveBeenCalledOnce();
      await userEvent.click(canvas.getByRole('button', { name: 'Clear' }));
    }
    if (args.columnVisibility) {
      await userEvent.click(canvas.getByRole('button', { name: 'Columns' }));
      await userEvent.click(await page.findByRole('menuitemcheckbox', { name: 'Category' }));
      await userEvent.keyboard('{Escape}');
      await expect(canvas.queryByRole('columnheader', { name: 'Category' })).not.toBeInTheDocument();
      await userEvent.click(canvas.getByRole('button', { name: 'Columns' }));
      await userEvent.click(await page.findByRole('menuitemcheckbox', { name: 'Category' }));
      await userEvent.keyboard('{Escape}');
    }
  }
};

const members = [
  { id: 'maya', person: people.maya, role: 'Owner', status: 'Active', lastActive: 'Now' },
  { id: 'alex', person: people.alex, role: 'Admin', status: 'Active', lastActive: '12 min ago' },
  { id: 'sam', person: people.sam, role: 'Editor', status: 'Away', lastActive: '3 h ago' },
  { id: 'jo', person: people.jo, role: 'Editor', status: 'Invited', lastActive: '—' },
  { id: 'lina', person: people.lina, role: 'Viewer', status: 'Active', lastActive: 'Yesterday' }
];
const memberTones = { Active: 'green', Away: 'amber', Invited: 'blue' };
const memberColumns = [
  { key: 'person', header: 'Member', accessor: (row) => row.person.name, render: (row) => <Person person={row.person} detail={row.person.email} /> },
  { key: 'role', header: 'Role', render: (row) => <Pill tone='gray' variant='soft' size='sm' radius='md'>{row.role}</Pill> },
  { key: 'status', header: 'Status', render: (row) => <Status value={row.status} tones={memberTones} /> },
  { key: 'lastActive', header: 'Last active', render: (row) => <span className='text-text-muted'>{row.lastActive}</span> }
];

function Members({ onOpen }) {
  const [message, setMessage] = useState('');
  return (
    <div className='space-y-2'>
      <DataTable
        caption='Team members'
        columns={memberColumns}
        rows={members}
        onRowClick={(row) => {
          setMessage(`Opened ${row.person.name}`);
          onOpen(row.id);
        }}
        getRowActions={(row) => [
          row.status === 'Invited'
            ? { label: 'Resend invitation', icon: 'Send', onSelect: () => setMessage(`Invitation resent to ${row.person.name}`) }
            : { label: 'Change role', icon: 'Pencil', onSelect: () => setMessage(`Change role for ${row.person.name}`) },
          { label: 'Remove from team', icon: 'Trash2', tone: 'danger', disabled: row.role === 'Owner' }
        ]}
      />
      <p role='status' className='min-h-5 text-xs text-text-muted'>{message}</p>
    </div>
  );
}

export const RowInteractions = {
  args: { onOpen: fn() },
  parameters: { docs: { description: { story: '`onRowClick` makes each row focusable and opens it with a click, Enter or Space; clicks on inner controls do not trigger it. `getRowActions` adds a per-row menu whose items can differ by row or be disabled.' } } },
  render: ({ onOpen }) => <Members onOpen={onOpen} />,
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const page = within(canvasElement.ownerDocument.body);
    const [owner, , , invited] = bodyRows(canvasElement);
    await userEvent.click(within(owner).getByText('Mei Castellanos'));
    await expect(args.onOpen).toHaveBeenCalledWith('maya');
    invited.focus();
    await userEvent.keyboard('{Enter}');
    await expect(args.onOpen).toHaveBeenLastCalledWith('jo');
    await userEvent.click(within(invited).getByRole('button', { name: 'Actions for jo' }));
    await userEvent.click(await page.findByRole('menuitem', { name: 'Resend invitation' }));
    await expect(canvas.getByRole('status')).toHaveTextContent('Invitation resent to Jo Morgan');
    await expect(args.onOpen).toHaveBeenCalledTimes(2);
    await userEvent.click(within(owner).getByRole('button', { name: 'Actions for maya' }));
    await expect(await page.findByRole('menuitem', { name: 'Remove from team' })).toHaveAttribute('aria-disabled', 'true');
    await userEvent.keyboard('{Escape}');
  }
};

export const GroupedRows = {
  parameters: { docs: { description: { story: '`groupBy(row)` returns `{ key, label }` and inserts collapsible bands with counts; the footer still totals every visible row.' } } },
  render: () => (
    <DataTable
      caption='Articles by category'
      density='compact'
      footer
      sortable
      columns={libraryColumns.filter((column) => column.key !== 'category')}
      rows={library}
      groupBy={(row) => ({ key: row.category, label: row.category })}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const group = canvas.getByRole('button', { name: /^Design/ });
    await expect(group).toHaveAttribute('aria-expanded', 'true');
    await userEvent.click(group);
    await expect(canvas.queryByText('Design tokens in production')).not.toBeInTheDocument();
    await userEvent.click(group);
    await expect(canvas.getByText('Design tokens in production')).toBeVisible();
  }
};

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// A year of reads per article: wide enough to scroll, so the pinned title and total stay in view.
const traffic = library.slice(0, 6).map((row, index) => {
  const reads = Object.fromEntries(months.map((month, column) => [month, (((index + 3) * (column + 5) * 97) % 2400) + 180]));
  return { id: row.id, title: row.title, ...reads, total: months.reduce((total, month) => total + reads[month], 0) };
});
const trafficColumns = [
  { key: 'title', header: 'Article', sticky: 'start', render: (row) => <span className='block w-56 truncate font-medium'>{row.title}</span> },
  ...months.map((month) => ({ key: month, header: month, align: 'right', width: 88, render: (row) => number.format(row[month]), footer: (rows) => number.format(sum(rows, month)) })),
  { key: 'total', header: 'Total', align: 'right', sticky: 'end', render: (row) => <span className='font-semibold'>{number.format(row.total)}</span>, footer: (rows) => number.format(sum(rows, 'total')) }
];

export const PinnedColumns = {
  parameters: {
    docs: { description: { story: '`sticky: start` and `sticky: end` pin the identifying and summary columns while the months scroll. Chevrons at the edges fade in where more columns wait, and the region pans with the arrow keys. Pinning releases when pinned columns would cover most of a narrow viewport.' } },
    visualAudit: { wide: 'A wide analytics table scrolls horizontally inside its frame by design.' }
  },
  render: () => <DataTable caption='Reads by month' footer sortable density='compact' columns={trafficColumns} rows={traffic} />,
  play: async ({ canvasElement }) => {
    const region = within(canvasElement).getByRole('region', { name: 'Reads by month scrollable table' });
    await verifyWideAndPhone(async (phone) => {
      await waitFor(() => expect(Boolean(region.querySelector('th[style*="sticky"]'))).toBe(!phone));
      // Arrow keys pan only when the months overflow the frame.
      if (region.scrollWidth <= region.clientWidth) return;
      region.scrollLeft = 0;
      region.focus();
      await userEvent.keyboard('{ArrowRight}');
      await waitFor(() => expect(region.scrollLeft).toBeGreaterThan(0));
    });
  }
};

export const PinnedColumnsRightToLeft = {
  parameters: {
    docs: { description: { story: 'The same table in right-to-left text. Pins are logical, so the start column sticks to the right edge and the total to the left, each with its seam facing the scrolling months; `getRowLabel` names each row by its title.' } },
    visualAudit: { wide: 'A wide analytics table scrolls horizontally inside its frame by design.' }
  },
  render: () => (
    <div dir='rtl'>
      <DataTable caption='Reads by month' footer selectable density='compact' columns={trafficColumns} rows={traffic} getRowLabel={(row) => row.title} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const region = within(canvasElement).getByRole('region', { name: 'Reads by month scrollable table' });
    await verifyWideAndPhone(async (phone) => {
      await waitFor(() => expect(Boolean(region.querySelector('th[style*="inset-inline-start"]'))).toBe(!phone));
      await expect(region.querySelector('th[style*="left"]')).toBeNull();
    });
    await expect(within(region).getByRole('checkbox', { name: `Select row ${traffic[0].title}` })).toBeInTheDocument();
  }
};

export const RequestStates = {
  args: { onRetry: fn() },
  parameters: {
    docs: {
      description: {
        story: 'The three request states side by side. `loading` keeps the header and fills the body with skeleton rows while announcing progress; `emptyTitle` and `emptyDescription` explain an empty collection; `error` replaces the rows with a recovery message and `onRetry` adds a host-owned retry.'
      }
    }
  },
  render: ({ onRetry }) => (
    <div className='grid gap-4'>
      <DataTable caption='Loading articles' columns={libraryColumns.slice(0, 4)} selectable loading />
      <DataTable caption='Empty library' columns={libraryColumns.slice(0, 4)} emptyTitle='No articles yet' emptyDescription='Start a draft to build your collection.' />
      <DataTable
        caption='Failed request'
        columns={libraryColumns.slice(0, 4)}
        error='Your connection was interrupted. Check your network and try again.'
        onRetry={onRetry}
      />
    </div>
  ),
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const [loading] = canvas.getAllByRole('table');
    await expect(within(loading).getByRole('status')).toHaveTextContent('Loading records…');
    await expect(loading.closest('[aria-busy]')).toHaveAttribute('aria-busy', 'true');
    await expect(canvas.getByRole('checkbox', { name: 'Select all' })).toBeDisabled();
    await expect(canvas.getByText('No articles yet')).toBeVisible();
    await expect(canvas.getByText('Unable to load records')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Try again' }));
    await expect(args.onRetry).toHaveBeenCalledOnce();
    if (import.meta.env.VITE_GAUDI_AUDIT) {
      const { page } = await import('vitest/browser');
      const previous = { width: window.innerWidth, height: window.innerHeight };
      try {
        for (const width of [320, 390]) {
          await page.viewport(width, 900);
          for (const region of canvas.getAllByRole('region').slice(1)) {
            for (const scrollLeft of [0, region.scrollWidth]) {
              region.scrollLeft = scrollLeft;
              await waitFor(() => {
                const visible = region.getBoundingClientRect();
                const message = region.querySelector('.ds-table-empty > *').getBoundingClientRect();
                expect(message.left).toBeGreaterThanOrEqual(visible.left - 1);
                expect(message.right).toBeLessThanOrEqual(visible.right + 1);
              });
            }
            region.scrollLeft = 0;
          }
        }
      } finally {
        await page.viewport(previous.width, previous.height);
      }
    }
  }
};

const pinnedColumns = libraryColumns.filter((column) => ['title', 'status', 'words', 'reads', 'change'].includes(column.key));

export const PinnedRows = {
  parameters: {
    docs: {
      description: {
        story: '`pinnableRows` adds Pin to top, Pin to bottom and Unpin to each row menu, and `defaultRowPinning` starts with a reference row in place. Pinned rows stay above or below the rest through sorting and search and stick under the header while the region scrolls (`maxHeight`). Open a row menu from its button, a right-click, or Shift+F10 anywhere in the row; focus returns to where it was when the menu closes.'
      }
    }
  },
  render: () => (
    <DataTable
      caption='Pinned articles'
      columns={pinnedColumns}
      rows={library}
      sortable
      density='compact'
      maxHeight='17rem'
      pinnableRows
      defaultRowPinning={{ top: ['kg'], bottom: [] }}
      getRowActions={() => [{ label: 'Open article', icon: 'ExternalLink' }]}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const page = within(canvasElement.ownerDocument.body);
    const first = () => bodyRows(canvasElement)[0];
    await expect(first()).toHaveAttribute('data-row-pinned', 'top');
    await userEvent.click(canvas.getByRole('button', { name: 'Words' }));
    await expect(first()).toHaveAttribute('data-row-id', 'kg');
    // Shift+F10 from inside the row opens its menu.
    const research = bodyRows(canvasElement).find((row) => row.dataset.rowId === 'rm');
    within(research).getByRole('button', { name: 'Actions for rm' }).focus();
    await userEvent.keyboard('{Shift>}{F10}{/Shift}');
    await userEvent.click(await page.findByRole('menuitem', { name: 'Pin to bottom' }));
    await waitFor(() => expect(bodyRows(canvasElement).at(-1)).toHaveAttribute('data-row-id', 'rm'));
    await expect(bodyRows(canvasElement).at(-1)).toHaveAttribute('data-row-pinned', 'bottom');
    // A right-click on the row opens the same menu.
    await userEvent.pointer({ keys: '[MouseRight]', target: within(bodyRows(canvasElement).at(-1)).getByText('Research methods for small teams') });
    await userEvent.click(await page.findByRole('menuitem', { name: 'Unpin row' }));
    await waitFor(() => expect(bodyRows(canvasElement).at(-1)).not.toHaveAttribute('data-row-pinned'));
  }
};

const longLibrary = Array.from({ length: 3 }, (_, round) => library.map((row) => ({ ...row, id: `${row.id}-${round}`, title: round ? `${row.title} (${round + 1})` : row.title }))).flat();

export const StickyPageHeader = {
  parameters: {
    docs: {
      description: {
        story: '`stickyHeader="page"` keeps the header in view under the page chrome while the page itself scrolls; `stickyOffset` sets the height of that chrome. In page mode the table fits its container instead of scrolling sideways, so keep to the columns that matter.'
      }
    }
  },
  render: () => (
    <div className='grid gap-3'>
      <div className='sticky top-0 z-20 flex h-14 items-center border-b bg-surface/90 px-4 text-sm font-medium backdrop-blur'>Gaudi · Library</div>
      <DataTable caption='Articles under app chrome' columns={pinnedColumns} rows={longLibrary} density='compact' stickyHeader='page' stickyOffset='3.5rem' />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const header = within(canvasElement).getByRole('columnheader', { name: 'Article' });
    const view = canvasElement.ownerDocument.defaultView;
    await verifyWideAndPhone(async (phone) => {
      await waitFor(() => expect(view.getComputedStyle(header).position).toBe(phone ? 'static' : 'sticky'));
      await expect(view.getComputedStyle(header).top).toBe(phone ? 'auto' : '56px');
    });
  }
};

const archive = Array.from({ length: 2000 }, (_, index) => {
  const row = library[index % library.length];
  return { ...row, id: `a${index + 1}`, title: `${row.title} · issue ${Math.floor(index / library.length) + 1}`, reads: (row.reads * (index + 3)) % 40000 };
});

export const VirtualScrolling = {
  parameters: {
    docs: {
      description: {
        story: 'Two thousand articles with `virtualize="auto"`: above 100 rows the region gets a 32rem height and renders only the rows in view, so sorting and search stay quick. The table keeps aria-rowcount and each row its aria-rowindex, so screen readers know the full size.'
      }
    }
  },
  render: () => <DataTable caption='Article archive' columns={pinnedColumns} rows={archive} sortable searchable density='compact' />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const table = canvas.getByRole('table');
    await expect(table).toHaveAttribute('aria-rowcount', String(archive.length + 1));
    await waitFor(() => expect(bodyRows(canvasElement).length).toBeGreaterThan(5));
    await expect(bodyRows(canvasElement).length).toBeLessThan(60);
    const region = canvas.getByRole('region', { name: 'Article archive scrollable table' });
    region.scrollTop = region.scrollHeight;
    await waitFor(() => expect(table).toHaveTextContent('issue 250'));
  }
};

const feed = Array.from({ length: 32 }, (_, index) => ({ ...library[index % library.length], id: `f${index + 1}`, title: `${library[index % library.length].title} · ${index + 1}` }));

function IncrementalLibrary() {
  const [count, setCount] = useState(8);
  const [loadingMore, setLoadingMore] = useState(false);
  const [onScroll, setOnScroll] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const load = () => {
    setLoadingMore(true);
    timer.current = setTimeout(() => {
      setCount((current) => Math.min(feed.length, current + 8));
      setLoadingMore(false);
    }, 600);
  };
  return (
    <div className='grid gap-3'>
      <Checkbox label='Load as I scroll' checked={onScroll} onCheckedChange={setOnScroll} />
      <DataTable
        caption='Latest articles'
        columns={pinnedColumns}
        rows={feed.slice(0, count)}
        density='compact'
        maxHeight={onScroll ? '18rem' : undefined}
        onLoadMore={load}
        hasMore={count < feed.length}
        loadingMore={loadingMore}
        loadMoreOnScroll={onScroll}
      />
    </div>
  );
}

export const LoadMore = {
  parameters: {
    docs: {
      description: {
        story: '`onLoadMore`, `hasMore` and `loadingMore` add a Load more action for collections the host fetches in batches; the result is announced when each batch lands. With `loadMoreOnScroll` the next batch is requested as the last row scrolls into view.'
      }
    }
  },
  render: () => <IncrementalLibrary />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(bodyRows(canvasElement)).toHaveLength(8);
    await userEvent.click(canvas.getByRole('button', { name: 'Load more' }));
    await expect(canvas.getByRole('button', { name: 'Loading more…' })).toBeDisabled();
    await waitFor(() => expect(bodyRows(canvasElement)).toHaveLength(16), { timeout: 3000 });
    await waitFor(() => expect(canvas.getByText('16 records loaded')).toBeInTheDocument());
  }
};

const defaultSort = [{ id: 'updated', desc: true }];

function GuardedLibrary() {
  const [sorting, setSorting] = useState(defaultSort);
  const [selection, setSelection] = useState({});
  const [log, setLog] = useState('Sorted by most recently updated.');
  return (
    <div className='grid gap-3'>
      <DataTable
        caption='Review queue'
        columns={pinnedColumns.concat(libraryColumns.find((column) => column.key === 'updated'))}
        rows={library}
        sortable
        selectable
        density='compact'
        sorting={sorting}
        onSortingChange={(next) => {
          // Replace: the queue is never unsorted, so clearing a sort returns to the default.
          if (!next.length) {
            setSorting(defaultSort);
            setLog('A sort is required here, so the queue went back to most recently updated.');
            return;
          }
          setSorting(next);
          setLog(`Sorted by ${next.map((entry) => `${entry.id} ${entry.desc ? 'descending' : 'ascending'}`).join(', ')}.`);
        }}
        selection={selection}
        onSelectionChange={(next) => {
          // Refuse: reviewers take at most three articles at a time.
          if (Object.keys(next).length > 3) {
            setLog('Reviewers take up to three articles at a time; that selection was not applied.');
            return;
          }
          setSelection(next);
          setLog(`${Object.keys(next).length} of 3 review slots used.`);
        }}
      />
      <p role='status' className='min-h-5 text-xs text-text-muted'>{log}</p>
    </div>
  );
}

export const ControlledState = {
  parameters: {
    docs: {
      description: {
        story: 'With `sorting`, `selection`, `expanded` or `rowPinning` controlled, the host decides what each change becomes. Here the host replaces an empty sort with the default and refuses a fourth selection; the table shows only what the host applies.'
      }
    }
  },
  render: () => <GuardedLibrary />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const words = canvas.getByRole('button', { name: 'Words' });
    await userEvent.click(words);
    await userEvent.click(words);
    await userEvent.click(words);
    await expect(canvas.getByText(/went back to most recently updated/)).toBeVisible();
    await expect(canvas.getByRole('columnheader', { name: 'Updated' })).toHaveAttribute('aria-sort', 'descending');
    const boxes = canvas.getAllByRole('checkbox', { name: /^Select row/ });
    for (const box of boxes.slice(0, 4)) await userEvent.click(box);
    await expect(canvas.getByText(/that selection was not applied/)).toBeVisible();
    await expect(canvas.getByText('3 selected')).toBeVisible();
  }
};

function ExportableLibrary() {
  const [preview, setPreview] = useState('');
  return (
    <div className='grid gap-3'>
      <DataTable
        caption='Export articles'
        columns={pinnedColumns.map((column) => (column.key === 'title' ? { ...column, exportValue: (value, row) => `${value} — ${row.author.name}` } : column))}
        rows={library}
        searchable
        sortable
        selectable
        density='compact'
        exportable={{
          filename: 'articles.csv',
          onExport: (csv) => {
            setPreview(csv);
            return false;
          }
        }}
      />
      {preview && <CodeBlock code={preview} language='csv' label='CSV export' />}
    </div>
  );
}

export const ExportCsv = {
  name: 'Export filtered articles to CSV',
  parameters: {
    docs: {
      description: {
        story: '`exportable` adds Export CSV to the toolbar. The file follows the table: visible columns, the current search and sort, and only the selected rows when there is a selection. `exportValue(value, row)` on a column formats its cell for the file, and `onExport` can take over saving; this example previews the file instead.'
      }
    }
  },
  render: () => <ExportableLibrary />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(canvas.getByRole('searchbox'), 'design');
    await userEvent.click(canvas.getByRole('button', { name: 'Export CSV' }));
    const preview = await canvas.findByRole('region', { name: 'CSV export' });
    await expect(preview).toHaveTextContent('Article,Status,Words,Reads,30 days');
    await expect(preview).toHaveTextContent('Design tokens in production — Lina Ahmed');
    await expect(preview).not.toHaveTextContent('knowledge graphs');
  }
};
