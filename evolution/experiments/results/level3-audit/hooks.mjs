import { registerHooks } from 'node:module';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
registerHooks({ resolve(spec, ctx, next) {
  if (spec.startsWith('.') && !/\.(ts|js|mjs|json)$/.test(spec)) {
    for (const suf of ['.ts', '/index.ts']) { const u = new URL(spec + suf, ctx.parentURL); if (existsSync(fileURLToPath(u))) return next(u.href, ctx); }
  }
  return next(spec, ctx);
}});
