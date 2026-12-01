import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import ts from 'typescript';

const glyphOrder = ['अ', 'A', 'Ա', 'א'];
const holdMs = 1900;
const cycleMs = holdMs + 2200;
const fontFamilies = ['fit-vf', 'fit-devanagari-vf'];
const require = createRequire(import.meta.url);
const source = ts.transpileModule(fs.readFileSync('components/layout/apar-logo.tsx', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
}).outputText;

// Exercise the actual component's font loading, script changes and lifecycle.
// This is deliberately not a substitute for browser layout/visual verification.
function mountLogo({ width = 390, touch = true, responsive = true, reduced = false,
  families = fontFamilies, wordmarkWidth = 79, withHero = false } = {}) {
  const states = [], setters = [], refs = [], effects = [], timers = new Map(), observers = new Set(), resizes = new Set();
  const documentListeners = new Map(), fontListeners = new Map(), motionListeners = new Set();
  const requests = [], properties = new Map();
  let now = 0, nextTimer = 1, stateCursor, refCursor, effectCursor, tree, hero, provider;
  const add = (listeners, name, fn) => {
    if (!listeners.has(name)) listeners.set(name, new Set());
    listeners.get(name).add(fn);
  };
  const motion = { matches: reduced, addEventListener: (_, fn) => motionListeners.add(fn), removeEventListener: (_, fn) => motionListeners.delete(fn) };
  const fonts = {
    ready: Promise.resolve(),
    load: async (face, glyph) => {
      requests.push({ face, glyph });
      const family = face.match(/"([^"]+)"/)?.[1];
      return families.includes(family) ? [{ family, status: 'loaded' }] : [];
    },
    forEach: fn => families.forEach(family => fn({ family: `"${family}"`, status: 'loaded' })),
    addEventListener: (name, fn) => add(fontListeners, name, fn),
    removeEventListener: (name, fn) => fontListeners.get(name)?.delete(fn),
  };
  const document = {
    hidden: false, documentElement: { dataset: {} }, fonts,
    addEventListener: (name, fn) => add(documentListeners, name, fn),
    removeEventListener: (name, fn) => documentListeners.get(name)?.delete(fn),
  };
  const window = { matchMedia: query => query.includes('prefers-reduced-motion') ? motion : { matches: touch || width <= 900 } };
  const hooks = {
    createContext: () => ({ Provider: Symbol("Provider") }),
    useContext: () => provider.props.value,
    useState(initial) {
      const index = stateCursor++;
      if (!(index in states)) states[index] = initial;
      setters[index] ??= value => { states[index] = typeof value === 'function' ? value(states[index]) : value; };
      return [states[index], setters[index]];
    },
    useRef(initial) { const index = refCursor++; return refs[index] ??= { current: initial }; },
    useEffect(fn, deps) {
      const index = effectCursor++, previous = effects[index];
      if (!previous || deps.some((value, i) => !Object.is(value, previous.deps[i]))) {
        effects[index] = { deps, fn, cleanup: previous?.cleanup, pending: true };
      }
    },
  };
  class IntersectionObserver {
    constructor(callback) { this.callback = callback; observers.add(this); }
    observe(element) { this.element = element; }
    disconnect() { observers.delete(this); }
  }
  class ResizeObserver {
    constructor(callback) { this.callback = callback; resizes.add(this); }
    observe() { this.callback(); }
    disconnect() { resizes.delete(this); }
  }
  class Clock extends Date { static now() { return now; } }
  const setTimeout = (fn, delay) => { const id = nextTimer++; timers.set(id, { fn, at: now + delay }); return id; };
  const clearTimeout = id => timers.delete(id);
  const module = { exports: {} };
  new Function('require', 'module', 'exports', 'window', 'document', 'IntersectionObserver', 'ResizeObserver', 'setTimeout', 'clearTimeout', 'Date', source)(name => {
    if (name === 'react') return hooks;
    if (name === './logo-pixel-dissolve') return { LogoPixelDissolve: () => null };
    if (name === '@/lib/motion-policy') return { useMobileLayout: () => touch || width <= 900, MOBILE_LAYOUT_QUERY: '(max-width: 900px)' };
    return require(name);
  }, module, module.exports, window, document, IntersectionObserver, ResizeObserver, setTimeout, clearTimeout, Clock);
  const container = { style: { setProperty: (key, value) => properties.set(key, value) } };
  const heroElement = {};
  const wordmark = { scrollWidth: wordmarkWidth };
  function nodes(root = tree) {
    const result = [];
    const visit = node => {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node)) return node.forEach(visit);
      result.push(node); visit(node.props?.children);
    };
    visit(root); return result;
  }
  function render() {
    stateCursor = refCursor = effectCursor = 0;
    provider = module.exports.AparLogoProvider({ children: null });
    tree = module.exports.AparLogo({ responsive });
    tree.props.ref.current = container;
    const inner = nodes().find(node => node.props?.className === 'apar-logo-inner');
    if (inner.props.ref) inner.props.ref.current = wordmark;
    if (withHero) {
      hero = module.exports.AparLogo({});
      hero.props.ref.current = heroElement;
    }
    for (const effect of effects) if (effect.pending) {
      effect.pending = false; effect.cleanup?.(); effect.cleanup = effect.fn();
    }
  }
  const flush = async () => { for (let i = 0; i < 8; i++) { await Promise.resolve(); render(); } };
  const visibleGlyph = root => nodes(root).find(node =>
    node.props?.className === 'apar-lead-char' && node.props.style.visibility === 'visible')?.props.children;
  render();
  return {
    document, requests, properties, flush,
    containsArtwork: () => nodes().some(node => ['svg', 'img', 'picture', 'canvas'].includes(node.type)),
    ready: () => tree.props['data-fonts-ready'] === 'true',
    glyph: () => visibleGlyph(tree),
    heroGlyph: () => visibleGlyph(hero),
    glyphs: () => nodes().filter(node => node.props?.className === 'apar-lead-char').map(node => node.props.children),
    intersect(value, target = container) {
      for (const observer of observers) if (observer.element === target) observer.callback([{ isIntersecting: value }]);
      render();
    },
    heroElement,
    hide(value) { document.hidden = value; documentListeners.get('visibilitychange')?.forEach(fn => fn()); render(); },
    reduce(value) { motion.matches = value; [...motionListeners].forEach(fn => fn()); render(); },
    resize(value) { wordmark.scrollWidth = value; [...resizes].forEach(observer => observer.callback()); },
    async advance(ms) {
      const end = now + ms;
      for (;;) {
        const next = [...timers].filter(([, timer]) => timer.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!next) break;
        now = next[1].at; timers.delete(next[0]); next[1].fn(); await flush();
      }
      now = end; await flush();
    },
    unmount() {
      effects.forEach(effect => effect.cleanup?.());
      assert.equal(timers.size, 0, 'no pending timers after unmount');
      assert.equal(observers.size + resizes.size + motionListeners.size, 0);
      assert.ok([...documentListeners.values(), ...fontListeners.values()].every(set => set.size === 0));
    },
  };
}

for (const [width, touch] of [[320, true], [390, true], [768, true], [1024, true], [1440, false]]) {
  for (const responsive of [true, false]) {
    test(`${responsive ? 'header' : 'hero'} cycles the four genuine Fit letters in order at ${width}px ${touch ? 'touch' : 'desktop'}`, async () => {
      const logo = mountLogo({ width, touch, responsive });
      assert.equal(logo.ready(), false);
      await logo.flush();
      assert.equal(logo.ready(), true);
      assert.equal(logo.glyph(), 'अ');
      assert.ok(logo.requests.every(request => request.face.startsWith('900 64px')));
      logo.intersect(true);
      for (let step = 1; step <= glyphOrder.length * 2; step++) {
        await logo.advance(step === 1 ? holdMs : cycleMs);
        assert.equal(logo.glyph(), glyphOrder[step % glyphOrder.length]);
      }
      logo.unmount();
    });
  }
}

test('header and hero keep the same phase across staggered entry and scrolling', async () => {
  const logo = mountLogo({ withHero: true });
  await logo.flush();
  const expectBoth = glyph => assert.deepEqual([logo.glyph(), logo.heroGlyph()], [glyph, glyph]);
  logo.intersect(true);
  await logo.advance(650);
  logo.intersect(true, logo.heroElement);
  await logo.advance(holdMs - 650); expectBoth('A');
  logo.intersect(false, logo.heroElement);
  await logo.advance(cycleMs); expectBoth('Ա');
  await logo.advance(cycleMs - 50);
  logo.intersect(true, logo.heroElement);
  await logo.advance(50); expectBoth('א');
  logo.intersect(false);
  await logo.advance(cycleMs); expectBoth('अ');
  logo.unmount();
});

test('logo pauses offscreen and in background tabs, then resumes without duplicate loops', async () => {
  const logo = mountLogo(); await logo.flush();
  await logo.advance(10000); assert.equal(logo.glyph(), 'अ');
  logo.intersect(true); await logo.advance(holdMs); assert.equal(logo.glyph(), 'A');
  logo.intersect(false); await logo.advance(10000); assert.equal(logo.glyph(), 'A');
  logo.intersect(true); logo.hide(true); await logo.advance(10000); assert.equal(logo.glyph(), 'A');
  logo.hide(false); await logo.advance(holdMs); assert.equal(logo.glyph(), 'Ա');
  logo.unmount();
});

test('reduced motion stays static and preference changes take effect immediately', async () => {
  const logo = mountLogo({ reduced: true }); await logo.flush(); logo.intersect(true);
  await logo.advance(10000); assert.equal(logo.glyph(), 'अ');
  logo.reduce(false); await logo.advance(holdMs); assert.equal(logo.glyph(), 'A');
  logo.reduce(true); await logo.advance(10000); assert.equal(logo.glyph(), 'A');
  logo.unmount();
});

test('a brief tab switch gives the current letter a full dissolve and reading hold', async () => {
  const logo = mountLogo(); await logo.flush(); logo.intersect(true);
  await logo.advance(holdMs);
  logo.hide(true); await logo.advance(120); logo.hide(false);
  await logo.advance(cycleMs - 121); assert.equal(logo.glyph(), 'A');
  await logo.advance(1); assert.equal(logo.glyph(), 'Ա');
  logo.unmount();
});

for (const [family, glyph] of [['fit-vf', 'A'], ['fit-devanagari-vf', 'अ']]) {
  test(`when only ${family} loads its genuine letter remains visible and still`, async () => {
    const logo = mountLogo({ families: [family] }); await logo.flush(); logo.intersect(true);
    await logo.advance(10000);
    assert.equal(logo.ready(), false);
    assert.equal(logo.glyph(), glyph);
    logo.unmount();
  });
}

test('the sequence is fixed and the header scales to its reserved width', async () => {
  const logo = mountLogo({ families: [...fontFamilies, 'fit-hebrew-vf'], wordmarkWidth: 100 });
  await logo.flush();
  assert.equal(logo.containsArtwork(), false);
  assert.deepEqual(logo.glyphs(), glyphOrder);
  assert.deepEqual([...new Set(logo.requests.map(request => request.glyph))].sort(), ['अPĀR', 'AԱאPĀR', 'அ'].sort());
  assert.equal(logo.properties.get('--apar-logo-scale'), '0.8');
  logo.resize(79); assert.equal(logo.properties.get('--apar-logo-scale'), '1');
  logo.unmount();
});

for (const tamil of ['fit-tamil-variable', 'apar-fit-tamil-local']) {
  test(`the two wordmarks include live அ after Hebrew when ${tamil} is loaded`, async () => {
    const logo = mountLogo({ families: [...fontFamilies, tamil], withHero: true });
    await logo.flush();
    assert.deepEqual(logo.glyphs(), [...glyphOrder, 'அ']);
    logo.intersect(true);
    logo.intersect(true, logo.heroElement);
    await logo.advance(holdMs + 3 * cycleMs);
    assert.deepEqual([logo.glyph(), logo.heroGlyph()], ['அ', 'அ']);
    await logo.advance(cycleMs);
    assert.deepEqual([logo.glyph(), logo.heroGlyph()], ['अ', 'अ']);
    logo.unmount();
  });
}

test('script changes wait for the hero entrance to finish', async () => {
  const logo = mountLogo(); await logo.flush();
  logo.document.documentElement.dataset.heroEntrance = '1'; logo.intersect(true);
  await logo.advance(3000); assert.equal(logo.glyph(), 'अ');
  delete logo.document.documentElement.dataset.heroEntrance;
  await logo.advance(250 + holdMs); assert.equal(logo.glyph(), 'A');
  logo.unmount();
});
