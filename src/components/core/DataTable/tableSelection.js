// Header select-all acts on a set of row ids (every filtered row, across pages),
// leaving the selection of rows outside that set as it was.

/** 'all', 'some' or 'none' of `ids` are selected; an empty set is 'none'. */
export const selectionState = (selection, ids) => {
  let count = 0;
  for (const id of ids) if (selection?.[id]) count += 1;
  if (count === 0) return 'none';
  return count === ids.length ? 'all' : 'some';
};

/** Selects (or clears) every id in `ids`; other entries are kept. */
export const toggleRowsSelection = (selection, ids, checked) => {
  const next = { ...selection };
  for (const id of ids) {
    if (checked) next[id] = true;
    else delete next[id];
  }
  return next;
};
