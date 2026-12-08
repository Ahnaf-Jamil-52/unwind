// Lets `npm run test:unit` run the TypeScript sources as they are: the app imports without file
// extensions (the bundler resolves them), so plain Node needs to try `.ts` for relative imports.
// The Devvit server runtime only exists on Reddit, so tests get an in-memory stand-in for it.
import { registerHooks } from 'node:module';

const FAKE_DEVVIT = new URL('./fake-devvit.ts', import.meta.url).href;

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === '@devvit/web/server') return { url: FAKE_DEVVIT, shortCircuit: true };
    try {
      return next(specifier, context);
    } catch (err) {
      const relative = specifier.startsWith('.') || specifier.startsWith('/');
      if (relative && err?.code === 'ERR_MODULE_NOT_FOUND') return next(`${specifier}.ts`, context);
      throw err;
    }
  },
});
