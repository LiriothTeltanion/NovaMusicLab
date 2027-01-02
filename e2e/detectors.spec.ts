import { expect, test } from '@playwright/test';
import { mouseOnlyControls, pressEachControl, walkWithTab } from './support/keyboard';
import { foreignStrings } from './support/languages';
import { measureLayout } from './support/layout';
import { whatMoves, whatNeverRests } from './support/motion';
import { readStrings } from './support/museum';

/**
 * A test that cannot fail protects nothing. These small pages carry one fault
 * each, on purpose, next to the same thing done well, and every detector has
 * to find the first and leave the second alone.
 */
test.skip(({ viewport }) => (viewport?.width ?? 0) < 1_000, 'The detectors are the same in every window size.');
test.use({ reducedMotion: 'no-preference' });

const page = (body: string, style = '') => `<!doctype html><html lang="en"><head>
<meta name="viewport" content="width=device-width, initial-scale=1"><style>
  body { margin: 0; font: 16px/1.5 sans-serif } :focus-visible { outline: 3px solid blue } ${style}
</style></head><body><main>${body}</main></body></html>`;

test('small, cut and overflowing text is found', async ({ page: tab }) => {
  await tab.setContent(page(
    '<p class="tiny">Too small to read</p><p>Comfortable</p>'
    + '<p class="cut">A name that is far too long for its box</p>'
    + '<p class="cut" title="Another name that is far too long">Another name that is far too long</p>',
    '.tiny { font-size: 9px } .cut { width: 90px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis }',
  ));
  const healthy = await measureLayout(tab);
  expect(healthy.tiny.map(({ example, size }) => `${example} ${size}`)).toEqual(['Too small to read 9']);
  expect(healthy.cut).toEqual(['A name that is far too long for its box']);
  expect(healthy.overflow).toBe(0);

  await tab.setContent(page('<div style="width: 3000px">Wide</div>'));
  expect((await measureLayout(tab)).overflow).toBeGreaterThan(1_000);
});

test('a page too wide for a phone is found, though the phone zooms out to show it', async ({ browser }) => {
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true });
  await phone.setContent(page('<div style="width: 475px; height: 40px">Twelve years in one row</div>'));
  expect((await measureLayout(phone)).overflow).toBeGreaterThan(60);
  await phone.setContent(page('<div style="max-width: 100%">Six and six</div>'));
  expect((await measureLayout(phone)).overflow).toBe(0);
  await phone.close();
});

test('text in another language is found, and names are left alone', () => {
  const read = (texts: string[], lang: 'en' | 'es' | 'he') =>
    foreignStrings(texts.map(text => ({ text, from: 'text' as const, visible: true })), lang);
  expect(read(['Noche 18-23', 'Night 18-23'], 'en')).toEqual(['Noche 18-23 <Noche>']);
  expect(read(['United Kingdom', 'Reino Unido', 'Bring Me the Horizon', '2.596 plays'], 'es')).toEqual(['United Kingdom <United Kingdom>']);
  expect(read(['Datos importados', 'Era de Oliver Tree', 'השמעות', 'Deafheaven'], 'he')).toEqual(['Datos importados <Datos>', 'Era de Oliver Tree <Era de>']);
});

test('only what reaches the visitor counts as read', async ({ page: tab }) => {
  await tab.setContent(page('<button aria-label="Brasil"><img alt="Brazil"></button><i aria-hidden="true">Spain</i><img alt="France">'));
  const reached = (await readStrings(tab)).filter(({ visible }) => visible).map(({ text }) => text);
  expect(reached).toEqual(['Brasil', 'France']);
});

test('endless motion is found, and motion that ends is not', async ({ page: tab }) => {
  const turn = '@keyframes turn { to { transform: rotate(1turn) } } div { width: 40px; height: 40px }';
  await tab.setContent(page('<div style="animation: turn 1s linear infinite"></div>', turn));
  expect(await whatNeverRests(tab)).toEqual([expect.stringContaining('repeats turn')]);

  await tab.setContent(page('<div id="box"></div><script>(function step(time) {'
    + 'document.getElementById("box").style.opacity = String((time % 1000) / 1000); requestAnimationFrame(step) })(0)</script>'));
  expect(await whatNeverRests(tab)).toContainEqual(expect.stringContaining('changes its style'));

  await tab.setContent(page('<div style="animation: turn 1s linear 1"></div>', turn));
  expect(await whatNeverRests(tab)).toEqual([]);
  expect(await whatMoves(tab)).toEqual([]);
});

test('what a keyboard cannot use is found', async ({ page: tab }) => {
  await tab.setContent(page(
    '<button>Good</button><button class="quiet">No ring</button>'
    + '<span class="click">Only a mouse can press this</span><a href="#x">Good link</a>',
    '.quiet:focus-visible { outline: none } .click { cursor: pointer }',
  ));
  expect(await mouseOnlyControls(tab)).toEqual([expect.stringContaining('Only a mouse can press this')]);
  expect(await walkWithTab(tab)).toEqual({ invisible: [expect.stringContaining('No ring')], trapped: [], unreached: [] });

  await tab.setContent(page('<button id="trap">Trap</button><button>Never reached</button><script>'
    + 'document.getElementById("trap").onkeydown = event => event.key === "Tab" && event.preventDefault()</script>'));
  await tab.locator('#trap').focus();
  expect((await walkWithTab(tab)).trapped).toEqual([expect.stringContaining('Trap')]);
});

test('a control that loses the keyboard or does not close is found', async ({ page: tab }) => {
  await tab.setContent(page(
    '<button class="a" aria-pressed="false">Keeps</button><button class="b" aria-pressed="false">Vanishes</button>'
    + '<button class="c" aria-haspopup="dialog" aria-expanded="false">Stuck open</button>'
    + '<button class="d" aria-haspopup="dialog" aria-expanded="false">Closes</button><script>'
    + 'document.querySelector(".b").onclick = event => event.target.replaceWith("gone");'
    + 'document.querySelector(".c").onclick = event => event.target.ariaExpanded = "true";'
    + 'const d = document.querySelector(".d"); d.onclick = () => { d.ariaExpanded = "true" };'
    + 'document.addEventListener("keydown", event => { if (event.key === "Escape") { d.ariaExpanded = "false"; d.focus() } })</script>',
  ));
  expect(await pressEachControl(tab, 'main')).toEqual({
    pressed: 4, losesFocus: ['"Vanishes" after pressing it'], staysOpen: ['"Stuck open"'],
  });
});
