import { describe, expect, it } from 'vitest';
import { optimizeSvgText } from '@/lib/processors/svg-optimizer';

describe('optimizeSvgText', () => {
  it('preserves fill="none" so stroked hollow paths do not turn solid black (BUG-005)', async () => {
    const input = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="none" stroke="#000" d="M 1.00000 2.50000 L 10.12345 20.0000" /></svg>`;
    const output = await optimizeSvgText(input);

    expect(output).toContain('fill="none"');
    expect(output).toContain('d="M 1 2.5 L 10.123 20"');
  });

  it('preserves referenced id attributes for gradients, clipPaths, and <use> while stripping unreferenced ids', async () => {
    const input = `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
        <metadata><rdf:RDF>editor junk</rdf:RDF></metadata>
        <defs>
          <linearGradient id="grad1"><stop offset="0%" stop-color="#f00" /></linearGradient>
          <clipPath id="clip1"><rect width="50" height="50" /></clipPath>
          <g id="unused-wrapper"><path id="shape1" d="M0 0h10v10z" /></g>
        </defs>
        <g>
          <path id="orphan-id" fill="url(#grad1)" clip-path="url(#clip1)" d="M0 0h100v100z" opacity="1" />
        </g>
        <use href="#shape1" />
      </svg>
    `;

    const output = await optimizeSvgText(input);

    expect(output).toContain('id="grad1"');
    expect(output).toContain('id="clip1"');
    expect(output).toContain('id="shape1"');
    expect(output).not.toContain('id="orphan-id"');
    expect(output).not.toContain('id="unused-wrapper"');
    expect(output).not.toContain('<metadata');
    expect(output).not.toContain('opacity="1"');
  });

  it('preserves ids referenced by CSS selectors inside <style> blocks', async () => {
    const input = `<svg xmlns="http://www.w3.org/2000/svg"><style>#hero { fill: red; }</style><path id="hero" d="M0 0h5v5z" /></svg>`;
    const output = await optimizeSvgText(input);
    expect(output).toContain('id="hero"');
  });

  it('preserves spacing inside <text> elements', async () => {
    const input = `<svg xmlns="http://www.w3.org/2000/svg"><text>Hello   World</text></svg>`;
    const output = await optimizeSvgText(input);
    expect(output).toContain('Hello   World');
  });
});
