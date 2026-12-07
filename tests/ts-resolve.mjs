// Lets `npm run test:unit` run the TypeScript sources as they are: the app imports without file
// extensions (the bundler resolves them), so plain Node needs to try `.ts` for relative imports.
import { registerHooks } from 'node:module';

registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch (err) {
      const relative = specifier.startsWith('.') || specifier.startsWith('/');
      if (relative && err?.code === 'ERR_MODULE_NOT_FOUND') return next(`${specifier}.ts`, context);
      throw err;
    }
  },
});
