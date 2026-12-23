import { describe, expect, it } from 'vitest';
import { initApp } from '../ui';

describe('app mounts', () => {
  it('renders all four panels into #app and the add panel has a readout', () => {
    // jsdom has no 2D canvas; renderers are built to no-op when getContext is null.
    HTMLCanvasElement.prototype.getContext = () => null as never;

    const root = document.createElement('div');
    root.id = 'app';
    document.body.append(root);

    initApp(root);

    expect(root.querySelector('#intro')).not.toBeNull();
    expect(root.querySelector('#add')).not.toBeNull();
    expect(root.querySelector('#scalar')).not.toBeNull();
    expect(root.querySelector('#hard')).not.toBeNull();

    // The add panel exposes the world toggle (ℝ / 𝔽ₚ).
    const segButtons = root.querySelectorAll('#add .seg-btn');
    expect(segButtons.length).toBe(2);

    root.remove();
  });

  it('puts an exhibit strip after the hero whose links reach every panel', () => {
    HTMLCanvasElement.prototype.getContext = () => null as never;

    const root = document.createElement('div');
    root.id = 'app';
    document.body.append(root);

    initApp(root);

    const main = root.querySelector('main')!;
    const strip = main.querySelector('nav.exhibit-strip')!;
    expect(strip).not.toBeNull();
    // Hero, then the strip, then the four panels.
    expect(main.children[0].classList.contains('cl-hero')).toBe(true);
    expect(main.children[1]).toBe(strip);

    const links = [...strip.querySelectorAll<HTMLAnchorElement>('a.exhibit-strip-item')];
    expect(links.map((a) => a.getAttribute('href'))).toEqual([
      '#intro',
      '#add',
      '#scalar',
      '#hard',
    ]);
    for (const a of links) {
      expect(root.querySelector(a.getAttribute('href')!)).not.toBeNull();
      // The two-digit number is hidden from screen readers.
      expect(a.querySelector('.exhibit-strip-num')!.getAttribute('aria-hidden')).toBe('true');
    }

    root.remove();
  });
});
