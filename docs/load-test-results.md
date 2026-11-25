# Yadette — Load test report

> 2026-11-25T17:29:36.217Z · real PostgreSQL, fake Telegram transport
> Numbers describe application + database capacity; Telegram network latency is excluded.

## Workload

| Metric | Value |
| --- | --- |
| Simulated users (UI flow) | 10,000 |
| Updates per user | 7 |
| Total updates | 70,000 |
| Update concurrency | 96 |
| UI phase duration | 146.52 s |
| UI throughput | 477.7 updates/s |
| p50 / p95 / p99 latency | 178.9 / 362.7 / 425.8 ms |
| Handler errors | 0 |
| Cross-user data leaks | 0 |
| Leftover flow states | 0 |

## Reminder burst (two workers racing)

| Metric | Value |
| --- | --- |
| Users with a birthday today | 10,000 |
| Due candidates found | 10,000 |
| Scheduler due query | 719.80 ms |
| Delivered chats | 10,000 |
| Duplicate deliveries | 0 |
| Notification rows | 10,000 |
| Burst duration | 48.30 s |

✅ No handler errors.
✅ Every user owns exactly their own person.
✅ Exactly one reminder per user, even with two workers.

