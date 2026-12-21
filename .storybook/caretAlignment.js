// Screen distance between the painted smooth caret and the native caret position:
// the input's content-box start plus the width of the text before the selection.
export function caretOffset(input) {
  const caret = input.ownerDocument.querySelector('[data-slot="input-caret"]');
  if (!caret || !input.hasAttribute('data-smooth-caret-active')) return Number.NaN;
  const style = getComputedStyle(input);
  const box = input.getBoundingClientRect();
  const scale = box.width / input.offsetWidth;
  const context = input.ownerDocument.createElement('canvas').getContext('2d');
  context.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  context.letterSpacing = style.letterSpacing;
  const text = context.measureText(input.value.slice(0, input.selectionStart)).width;
  const expected = box.left + (input.clientLeft + parseFloat(style.paddingLeft) + text - input.scrollLeft) * scale;
  return caret.getBoundingClientRect().left - expected;
}

// Finite animations only: the caret's own blink repeats forever.
export function settleAnimations(element) {
  return Promise.all(element.getAnimations().filter(animation => animation.effect.getTiming().iterations !== Infinity).map(animation => animation.finished));
}
