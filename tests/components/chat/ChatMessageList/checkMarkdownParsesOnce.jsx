import { createRoot } from 'react-dom/client';
import { expect } from 'storybook/test';
import { act } from '../../../support/reactAct.js';
import { ChatMessageMarkdown, ChatMessageParts } from '../../../../src/components/chat/ChatMessageList/index.js';

// Both markdownFences and the block grammar start with text.split('\n'), so splits of this exact string count
// parses of it. The inline grammar runs String#match over each block's text, so matches on ITEM count the
// inline work a render repeats. The marker keeps unrelated calls out of both counts.
const TEXT = 'Parse-once marker reply.\n\n- First **point** [1]\n- Second `point`';
const ITEM = 'First **point** [1]';

function countWork() {
  const { split, match } = String.prototype;
  const counter = {
    parses: 0,
    inline: 0,
    restore: () => Object.assign(String.prototype, { split, match })
  };
  String.prototype.split = function countedSplit(...args) {
    if (String(this) === TEXT) counter.parses += 1;
    return split.apply(this, args);
  };
  String.prototype.match = function countedMatch(...args) {
    if (String(this) === ITEM) counter.inline += 1;
    return match.apply(this, args);
  };
  return counter;
}

/** A stored reply is parsed once, however often the thread around it re-renders. */
export async function checkMarkdownParsesOnce(canvasElement) {
  if (import.meta.env.MODE !== 'test') return;
  const host = document.createElement('div');
  canvasElement.append(host);
  const root = createRoot(host);
  const work = countWork();
  try {
    await act(() => root.render(<ChatMessageMarkdown>{TEXT}</ChatMessageMarkdown>));
    const { parses, inline } = work;
    await expect(parses).toBeGreaterThan(0);
    await expect(inline).toBeGreaterThan(0);
    // The same props, as when another reply in the thread receives a token: no parse and no inline work.
    await act(() => root.render(<ChatMessageMarkdown>{TEXT}</ChatMessageMarkdown>));
    await expect(work.inline).toBe(inline);
    // A changed non-text prop re-renders without re-parsing.
    await act(() => root.render(<ChatMessageMarkdown streaming className='mt-1'>{TEXT}</ChatMessageMarkdown>));
    await expect(work.parses).toBe(parses);
    await expect(host.querySelector('strong')).toHaveTextContent('point');
    await act(() => root.render(<ChatMessageMarkdown>{`${TEXT} more`}</ChatMessageMarkdown>));
    await expect(host).toHaveTextContent('point more');

    // Through ChatMessageParts: an unchanged parts array keeps its gathered sources, so the reply skips rendering.
    const parts = [{ type: 'text', text: TEXT }, { type: 'source', title: 'Reading Lab study', url: 'https://example.com/study' }];
    await act(() => root.render(<ChatMessageParts parts={parts} />));
    const stored = { ...work };
    await act(() => root.render(<ChatMessageParts parts={parts} />));
    await expect(work.parses).toBe(stored.parses);
    await expect(work.inline).toBe(stored.inline);
    await expect(host.querySelector('[aria-label="Source 1: Reading Lab study"]')).not.toBeNull();
  } finally {
    work.restore();
    await act(() => root.unmount());
    host.remove();
  }
}
