import { defineState } from '@minimax/mcode-plugin-extension';

export const state = defineState({ request: { default: -1 }, faulted: { default: false } });

declare module '@minimax/mcode-plugin-extension' {
  interface ExtensionStateRegistry {
    readonly spec: typeof state.spec;
  }
}
