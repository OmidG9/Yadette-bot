import { createServer, type Server } from 'node:http';
import { logger } from '../../shared/logger/index.js';
import { toError } from '../../shared/errors/index.js';
import type { PaymentService } from './payment.service.js';

export interface PaymentCallbackServerOptions {
  payments: PaymentService;
  port: number;
}

function html(title: string, body: string): string {
  return `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8">
<title>${title}</title>
<style>body{font-family:Tahoma,sans-serif;max-width:560px;margin:80px auto;padding:24px;line-height:1.9}
.ok{color:#0a7a3b}.bad{color:#b42318}</style></head><body>${body}</body></html>`;
}

/**
 * The bank gateway redirects the payer's browser here. This is deliberately a
 * separate tiny server: the bot itself is long-polling and has no web port.
 * Only the configured public URL should be routed to it by a reverse proxy.
 */
export function createPaymentCallbackServer(
  options: PaymentCallbackServerOptions,
): Server {
  const { payments } = options;

  return createServer((req, res) => {
    const send = (status: number, body: string): void => {
      res.writeHead(status, { 'content-type': 'text/html; charset=utf-8' });
      res.end(body);
    };

    const url = new URL(req.url ?? '/', 'http://localhost');
    if (req.method !== 'GET' || !url.pathname.endsWith('/payments/zarinpal/callback')) {
      send(404, html('پیدا نشد', '<h1 class="bad">404</h1>'));
      return;
    }

    const authority = url.searchParams.get('Authority') ?? '';
    const status = url.searchParams.get('Status') ?? '';

    void payments
      .handleZarinpalCallback(authority, status)
      .then((result) => {
        if (result.ok) {
          send(
            200,
            html(
              'پرداخت موفق',
              '<h1 class="ok">✅ پرداخت تأیید شد</h1><p>می‌تونی به تلگرام برگردی؛ اشتراکت فعال شد.</p>',
            ),
          );
          return;
        }
        send(
          200,
          html(
            'پرداخت ناموفق',
            '<h1 class="bad">❌ پرداخت تأیید نشد</h1><p>اگه مبلغی کم شده، از تلگرام دوباره تلاش کن یا با پشتیبانی تماس بگیر.</p>',
          ),
        );
      })
      .catch((error: unknown) => {
        logger.error(
          { event: 'payment.callback.failed', err: toError(error) },
          'payment callback failed',
        );
        send(500, html('خطا', '<h1 class="bad">خطای موقت</h1>'));
      });
  });
}

export function startPaymentCallbackServer(options: PaymentCallbackServerOptions): Server {
  const server = createPaymentCallbackServer(options);
  server.on('error', (error: unknown) => {
    logger.error(
      { event: 'payment.callback.listen.failed', port: options.port, err: toError(error) },
      'payment callback server failed',
    );
  });
  server.listen(options.port, () => {
    logger.info(
      { event: 'payment.callback.listening', port: options.port },
      'payment callback server listening',
    );
  });
  return server;
}
