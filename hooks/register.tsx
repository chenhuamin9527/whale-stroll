import type { Register } from '@minimax/mcode-plugin-extension';
import { Box, Island } from '@minimax/mcode-plugin-extension/ui';
import { strings } from './strings';
import { FEAST_MS, STRIP_H } from './whale-art';

export { state } from './state';

export const register: Register = (on) => {
  on('session.start', async (ctx) => {
    ctx.store.onDidChange((change) => {
      if (change.key === 'hidden') ctx.ui.invalidate();
    });
    try {
      await ctx.command.register({
        name: 'whale',
        description: strings.command,
      });
    } catch {
      // A built-in, a skill or another plugin already holds the name.
    }
  });

  on('ui.fault', async (ctx) => {
    await ctx.state.set('faulted', true);
  });

  on('command.run', { command: 'whale' }, async (ctx, e) => {
    const arg = e.args.trim().toLowerCase();
    if (arg === 'rice' || arg === 'feed' || arg === '饭') {
      await ctx.store.set('hidden', false);
      await ctx.state.set('faulted', false);
      await ctx.state.set('request', ctx.clock.now());
      ctx.ui.invalidate();
      return { text: strings.fed };
    }
    if (arg) return { text: strings.help };
    const hide = (await ctx.store.get('hidden')) !== true && !ctx.state.get('faulted');
    await ctx.state.set('faulted', false);
    await ctx.state.set('request', -1);
    await ctx.store.set('hidden', hide);
    ctx.ui.invalidate();
    return { text: hide ? strings.hidden : strings.shown };
  });

  on('ui.render', { site: 'above-prompt', frameless: true, overlay: true }, async (ctx) => {
    if (ctx.state.get('faulted')) return undefined;
    if ((await ctx.store.get('hidden')) === true) return undefined;
    const request = ctx.state.get('request');
    const age = ctx.clock.now() - request;
    // A remounted Island should not replay an old feeding command.
    const feed = request >= 0 && age >= 0 && age < FEAST_MS ? request : -1;
    return Box({
      width: '100%',
      height: STRIP_H,
      position: 'relative',
      children: [
        Box({
          position: 'absolute',
          bottom: 0,
          left: 0,
          width: '100%',
          height: STRIP_H,
          children: Island({
            key: 'art',
            module: './stroll.tsx',
            width: '100%',
            height: '100%',
            props: { art: true },
          }),
        }),
        Box({
          position: 'absolute',
          bottom: 0,
          left: 0,
          width: '100%',
          height: 0,
          children: Island({
            key: 'drift',
            module: './stroll.tsx',
            width: '100%',
            height: 0,
            props: { feed },
          }),
        }),
      ],
    });
  });
};
