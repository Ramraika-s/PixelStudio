/// <reference lib="webworker" />

export {};

let aborted = false;

self.onmessage = async (event) => {
  if (event.data?.type === 'abort') {
    aborted = true;
    return;
  }

  const { tool, payload } = event.data;

  try {
    aborted = false;
    if (tool === 'svg-optimizer') {
      await handleSvgOptimization(payload.file);
    } else {
      throw new Error(`Unknown tool in svg.worker: ${tool}`);
    }
  } catch (err: any) {
    self.postMessage({ type: 'error', error: err.message });
  }
};

function assertNotAborted() {
  if (aborted) throw new Error('Operation cancelled by user.');
}

function postProgress(progress: number, message: string) {
  self.postMessage({ type: 'progress', progress, message });
}

/* ================================
   SVG Optimizer
================================ */

async function handleSvgOptimization(file: File) {
  postProgress(10, 'Reading SVG file...');
  const svgText = await file.text();
  assertNotAborted();

  // Fast path for simple SVGs
  if (!svgText.includes('<path') && !svgText.includes('<g') && !svgText.includes('<style')) {
      postProgress(90, 'Basic trim...');
      const trimmedText = svgText.replace(/<!--(?:.|\n|\r)*?-->/g, "").replace(/\s{2,}/g, ' ');
      const blob = new Blob([trimmedText], { type: 'image/svg+xml' });
      self.postMessage({
        type: 'result',
        fileName: file.name.replace(/\.svg$/i, '_optimized.svg'),
        resultUrl: URL.createObjectURL(blob),
        originalSize: file.size,
        optimizedSize: blob.size,
      });
      return;
  }

  const { parse, stringify } = await import('svgson');

  const trimNumbers = (value: string, precision = 3) =>
    value.replace(/-?\d*\.\d+/g, n =>
      parseFloat(n).toFixed(precision).replace(/\.?0+$/, '')
    );

  const DEFAULT_ATTRS: Record<string, string> = {
    fill: 'none',
    stroke: 'none',
    opacity: '1',
    'stroke-opacity': '1',
    'fill-opacity': '1'
  };

  postProgress(40, 'Parsing SVG...');
  const ast = await parse(svgText);
  assertNotAborted();

  const clean = (node: any): any => {
    if (node.name === 'metadata') return null;

    if (node.attributes) {
      delete node.attributes.id;
      delete node.attributes['data-name'];
      delete node.attributes['inkscape:version'];
      delete node.attributes['sodipodi:docname'];

      // Direct, faster attribute checks instead of Object.keys
      if (node.attributes.d) node.attributes.d = trimNumbers(node.attributes.d);
      if (node.attributes.points) node.attributes.points = trimNumbers(node.attributes.points);
      if (node.attributes.transform) node.attributes.transform = trimNumbers(node.attributes.transform);
      if (node.attributes['stroke-dasharray']) node.attributes['stroke-dasharray'] = trimNumbers(node.attributes['stroke-dasharray']);

      if (DEFAULT_ATTRS.fill === node.attributes.fill) delete node.attributes.fill;
      if (DEFAULT_ATTRS.stroke === node.attributes.stroke) delete node.attributes.stroke;
      if (DEFAULT_ATTRS.opacity === node.attributes.opacity) delete node.attributes.opacity;
      if (DEFAULT_ATTRS['stroke-opacity'] === node.attributes['stroke-opacity']) delete node.attributes['stroke-opacity'];
      if (DEFAULT_ATTRS['fill-opacity'] === node.attributes['fill-opacity']) delete node.attributes['fill-opacity'];

      if (node.attributes.style) {
        node.attributes.style = node.attributes.style
          .replace(/\s+/g, ' ')
          .replace(/;\s*/g, ';')
          .replace(/:\s*/g, ':')
          .replace(/;$/, '');
      }
    }

    if (node.children) {
      node.children = node.children.map(clean).filter(Boolean);
    }
    
    // Flatten redundant groups
    if (node.name === 'g' && node.children?.length === 1 && Object.keys(node.attributes).length === 0) {
      return node.children[0];
    }

    return node;
  };

  const optimizedAst = clean(ast);

  postProgress(80, 'Serializing SVG...');
  const optimizedSvg = stringify(optimizedAst);

  const blob = new Blob([optimizedSvg], { type: 'image/svg+xml' });

  self.postMessage({
    type: 'result',
    fileName: file.name.replace(/\.svg$/i, '_optimized.svg'),
    resultUrl: URL.createObjectURL(blob),
    originalSize: file.size,
    optimizedSize: blob.size
  });
}
