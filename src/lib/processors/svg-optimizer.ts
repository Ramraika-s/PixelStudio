import type { INode } from 'svgson';

/**
 * Only attributes whose SVG specification default matches the value below.
 * IMPORTANT: `fill` defaults to `black` (#000000) in SVG, NEVER `none`.
 * Removing `fill="none"` turns hollow stroked paths solid black.
 */
const SAFE_DEFAULT_ATTRS: Readonly<Record<string, string>> = {
  stroke: 'none',
  opacity: '1',
  'stroke-opacity': '1',
  'fill-opacity': '1',
};

const NUMERIC_TRIM_ATTRS = ['d', 'points', 'transform', 'stroke-dasharray'] as const;

export function trimSvgNumbers(value: string, precision = 3): string {
  return value.replace(/-?\d*\.\d+/g, (match) => {
    const num = parseFloat(match);
    if (!Number.isFinite(num)) return match;
    return num.toFixed(precision).replace(/\.?0+$/, '');
  });
}

/**
 * Collects every element `id` referenced via `url(#id)`, `href="#id"`,
 * `xlink:href="#id"`, or `#id` CSS selectors inside `<style>` blocks so
 * optimization never breaks gradients, masks, clipPaths, filters, or `<use>`.
 */
export function collectReferencedIds(root: INode): Set<string> {
  const referenced = new Set<string>();

  const scanUrlRefs = (text: string) => {
    const urlMatches = text.matchAll(/url\(\s*['"]?#([^)'"\s]+)['"]?\s*\)/g);
    for (const m of urlMatches) {
      if (m[1]) referenced.add(m[1]);
    }
  };

  const visit = (node: INode) => {
    if (node.attributes) {
      for (const [key, val] of Object.entries(node.attributes)) {
        if (!val) continue;
        if (key === 'href' || key === 'xlink:href') {
          const trimmed = val.trim();
          if (trimmed.startsWith('#') && trimmed.length > 1) {
            referenced.add(trimmed.slice(1));
          }
        }
        if (val.includes('url(')) {
          scanUrlRefs(val);
        }
      }
    }

    if (node.name === 'style' && node.children) {
      for (const child of node.children) {
        if (child.value) {
          scanUrlRefs(child.value);
          const idSelectors = child.value.matchAll(/#([A-Za-z_][\w-]*)/g);
          for (const m of idSelectors) {
            if (m[1]) referenced.add(m[1]);
          }
        }
      }
    }

    if (node.children) {
      for (const child of node.children) {
        visit(child);
      }
    }
  };

  visit(root);
  return referenced;
}

export function cleanSvgAst(node: INode, referencedIds: ReadonlySet<string>): INode | null {
  if (node.name === 'metadata') {
    return null;
  }

  const nextAttrs: Record<string, string> = node.attributes ? { ...node.attributes } : {};

  if (nextAttrs.id && !referencedIds.has(nextAttrs.id)) {
    delete nextAttrs.id;
  }
  delete nextAttrs['data-name'];
  delete nextAttrs['inkscape:version'];
  delete nextAttrs['sodipodi:docname'];

  for (const attr of NUMERIC_TRIM_ATTRS) {
    if (nextAttrs[attr]) {
      nextAttrs[attr] = trimSvgNumbers(nextAttrs[attr]);
    }
  }

  for (const [attr, defaultVal] of Object.entries(SAFE_DEFAULT_ATTRS)) {
    if (nextAttrs[attr] === defaultVal) {
      delete nextAttrs[attr];
    }
  }

  if (nextAttrs.style) {
    nextAttrs.style = nextAttrs.style
      .replace(/\s+/g, ' ')
      .replace(/;\s*/g, ';')
      .replace(/:\s*/g, ':')
      .replace(/;$/, '')
      .trim();
    if (!nextAttrs.style) {
      delete nextAttrs.style;
    }
  }

  const nextChildren = node.children
    ? node.children
        .map((child) => cleanSvgAst(child, referencedIds))
        .filter((child): child is INode => child !== null)
    : [];

  // Flatten redundant empty-attribute wrapper groups with a single child
  if (node.name === 'g' && nextChildren.length === 1 && Object.keys(nextAttrs).length === 0) {
    return nextChildren[0];
  }

  return {
    ...node,
    attributes: nextAttrs,
    children: nextChildren,
  };
}

export async function optimizeSvgText(
  svgText: string,
  checkAborted?: () => void
): Promise<string> {
  checkAborted?.();

  // Fast path only for trivial SVGs with no paths, groups, styles, defs, or text
  if (
    !svgText.includes('<path') &&
    !svgText.includes('<g') &&
    !svgText.includes('<style') &&
    !svgText.includes('<defs') &&
    !svgText.includes('<text')
  ) {
    return svgText
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/>\s+</g, '><')
      .trim();
  }

  const { parse, stringify } = await import('svgson');
  const ast = await parse(svgText);
  checkAborted?.();

  const referencedIds = collectReferencedIds(ast);
  const optimizedAst = cleanSvgAst(ast, referencedIds);
  if (!optimizedAst) {
    throw new Error('SVG optimization produced an empty document.');
  }

  checkAborted?.();
  return stringify(optimizedAst);
}
