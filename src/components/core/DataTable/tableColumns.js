// DataTable's convenience columns as engine column definitions.

/**
 * `sortDescFirst` states which direction a header's first click sorts; left
 * out, the engine infers it from the first rows' values (strings ascending),
 * which a server-sorted page or a column of empty first values cannot rely on.
 */
export const tableColumnDefinitions = (columns, sortable) =>
  columns.map((column) => ({
    id: column.key,
    accessorFn: column.accessor || ((row) => row[column.key]),
    header: column.header,
    cell: (context) => (column.render ? column.render(context.row.original) : context.getValue()),
    enableSorting: sortable && column.sortable !== false,
    sortDescFirst: column.sortDescFirst,
    enableGlobalFilter: column.searchable !== false,
    enableHiding: column.hideable !== false,
    sortFn: column.sortingFn || 'auto',
    meta: column
  }));
