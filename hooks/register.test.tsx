import type { MountedSite } from '@minimax/mcode-plugin-extension/testing';
import { expect, find, listCommands, mount, pointer, runCommand, test } from '@minimax/mcode-plugin-extension/testing';

import { register } from './register';

function svgSource(site: MountedSite, key: string): string {
  const found = find(site, { key });
  if (!found || found.node.type !== 'Svg') return '';
  const source = found.node.props.source;
  return typeof source === 'string' ? source : '';
}

test('registers /whale and draws the walking scene and the hit target', async () => {
  const site = await mount({ register, site: 'above-prompt' });
  expect((await listCommands(site)).some((command) => command.name === 'whale')).toBe(true);
  await site.advance(40);
  expect(svgSource(site, 'scene')).toContain('passX');
  expect(svgSource(site, 'scene')).toContain('data:image/webp;base64,');
  expect(svgSource(site, 'scene')).toContain('@keyframes swing');
  expect(find(site, { key: 'whale' })).toBeDefined();
});

test('/whale toggles visibility and shows again', async () => {
  const site = await mount({ register, site: 'above-prompt' });
  await site.advance(40);
  const off = await runCommand(site, 'whale');
  expect(off.text).toContain('去休息');
  expect(find(site, { key: 'scene' }) === undefined).toBe(true);
  expect(find(site, { key: 'whale' }) === undefined).toBe(true);
  const on = await runCommand(site, 'whale');
  expect(on.text).toContain('散步');
  await site.advance(40);
  expect(svgSource(site, 'scene')).toContain('passX');
});

test('/whale rice starts a meal and a speech bubble', async () => {
  const site = await mount({ register, site: 'above-prompt' });
  await site.advance(40);
  const res = await runCommand(site, 'whale', 'rice');
  expect(res.text).toContain('白饭');
  await site.advance(40);
  expect(svgSource(site, 'scene')).toContain('munch');
  expect(svgSource(site, 'fx-1')).toContain('白饭！开饭啦！');
});

test('a single tap pats, and a quick double tap feeds rice', async () => {
  const site = await mount({ register, site: 'above-prompt' });
  await site.advance(40);
  await pointer(site, 'drift', { type: 'down', x: 10, y: 2, button: 'left' });
  await pointer(site, 'drift', { type: 'up', x: 10, y: 2, button: 'left' });
  await site.advance(40);
  expect(svgSource(site, 'fx-1')).toContain('摸摸头');
  await pointer(site, 'drift', { type: 'down', x: 10, y: 2, button: 'left' });
  await pointer(site, 'drift', { type: 'down', x: 10, y: 2, button: 'left' });
  await site.advance(40);
  expect(svgSource(site, 'scene')).toContain('munch');
  expect(svgSource(site, 'fx-2')).toContain('白饭！开饭啦！');
});
