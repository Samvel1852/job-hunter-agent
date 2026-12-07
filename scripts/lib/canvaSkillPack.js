/** @typedef {{ textId: string, shapeId: string }} ChipPair */

const TEXT_WIDTH_PER_CHAR = 4.07;
const TEXT_WIDTH_BASE = 24;
const PILL_PADDING_TOTAL = 16;
const TEXT_INSET_LEFT = 8;
const TEXT_INSET_TOP = 3.4;
const PILL_HEIGHT = 20;
const GAP = 8;
const CONTENT_LEFT = 42;
const CONTENT_WIDTH = 690;
const ROW_STEP = 28;

/**
 * @param {string} label
 */
export function estimateTextWidth(label) {
  return Math.ceil(TEXT_WIDTH_PER_CHAR * label.length + TEXT_WIDTH_BASE);
}

/**
 * Pack skill labels onto existing chip pairs (same count).
 * @param {ChipPair[]} pairs sorted row-major on the master layout
 * @param {string[]} labels same length as pairs
 */
export function buildChipPackOperations(pairs, labels, startTop = 534) {
  if (pairs.length !== labels.length) {
    throw new Error(`Expected ${pairs.length} labels, got ${labels.length}`);
  }
  /** @type {Record<string, unknown>[]} */
  const operations = [];
  let x = CONTENT_LEFT;
  let y = startTop;
  let rowBottom = 0;

  for (let i = 0; i < labels.length; i += 1) {
    const label = labels[i];
    const textW = estimateTextWidth(label);
    const pillW = textW + PILL_PADDING_TOTAL;
    if (x + pillW > CONTENT_LEFT + CONTENT_WIDTH && x > CONTENT_LEFT) {
      x = CONTENT_LEFT;
      y += ROW_STEP;
    }
    const { textId, shapeId } = pairs[i];
    operations.push({ type: 'replace_text', locator_id: textId, text: label });
    operations.push({ type: 'resize_element', locator_id: textId, width: textW });
    operations.push({
      type: 'resize_element',
      locator_id: shapeId,
      width: pillW,
      height: PILL_HEIGHT,
    });
    operations.push({ type: 'position_element', locator_id: shapeId, left: x, top: y });
    operations.push({
      type: 'position_element',
      locator_id: textId,
      left: x + TEXT_INSET_LEFT,
      top: y + TEXT_INSET_TOP,
    });
    rowBottom = y + PILL_HEIGHT;
    x += pillW + GAP;
  }

  return { operations, lastRowBottom: rowBottom };
}

/**
 * @param {unknown} page json page from read-design
 */
export function extractChipPairs(page) {
  function chars(el) {
    return (el.textRegions ?? []).map((r) => r.characters ?? '').join('').trim();
  }
  const texts = page.elements
    .filter((e) => e.type === 'text')
    .map((e) => ({
      c: chars(e),
      id: e.locator_id,
      top: e.top,
      left: e.left,
    }))
    .filter((x) => x.c && x.top > 520 && x.top < 720);
  const shapes = page.elements
    .filter((e) => e.type === 'shape' && e.paths?.[0]?.fill?.color?.color === '#f2f2f2')
    .map((e) => ({ id: e.locator_id, top: e.top, left: e.left }));
  texts.sort((a, b) => a.top - b.top || a.left - b.left);
  shapes.sort((a, b) => a.top - b.top || a.left - b.left);
  if (texts.length !== shapes.length) {
    throw new Error(`Mismatched chips: ${texts.length} texts, ${shapes.length} shapes`);
  }
  const firstTop = Math.round(shapes[0]?.top ?? 534);
  return {
    pairs: texts.map((t, i) => ({ textId: t.id, shapeId: shapes[i].id, top: t.top })),
    startTop: firstTop,
  };
}