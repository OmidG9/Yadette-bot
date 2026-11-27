/**
 * Design preview for the Telegram Mini App.
 *
 * Serves only the static shell and the `?preview=...` sample screens. The API
 * is intentionally backed by an empty services object, so no real user data is
 * reachable without Telegram initData.
 *
 *   pnpm webapp:preview
 *   http://localhost:8082/app/?preview=1
 *   http://localhost:8082/app/?preview=admin#/admin
 */
import { createMiniAppServer } from '../src/modules/miniapp/miniapp.server.js';
import type { Services } from '../src/container.js';

const port = Number(process.env.WEBAPP_PORT ?? 8082);
const server = createMiniAppServer({ services: {} as Services, port });

server.listen(port, () => {
  process.stdout.write(`Mini App preview: http://localhost:${port}/app/?preview=1\n`);
  process.stdout.write(`Admin preview:    http://localhost:${port}/app/?preview=admin#/admin\n`);
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => server.close(() => process.exit(0)));
}
