import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
// web-push 4 is ESM with named exports only and ships no types; `@types/web-push` 3.6.4 still
// describes `sendNotification`, `RequestOptions` and `SendResult` exactly as v4 exports them
// (checked against `src/web-push-lib.js`), so it stays until upstream publishes its own.
import { sendNotification } from 'web-push';

import { NotificationController } from 'core/controllers/Notification';

import { ENV } from '../../../config/index.js';

import type { Env } from '../../../config/index.js';
import type { PushTarget } from 'core/controllers/Notification';
import type { RequestOptions, SendResult } from 'web-push';

/**
 * A day. A reminder no phone could take for a whole day is not worth delivering
 * later: by then the card on the dashboard says the same thing.
 */
const TIME_TO_LIVE_SECONDS = 24 * 60 * 60;

/** What a phone shows, and where tapping it goes. Nothing about anyone's health (`0054`). */
export type PushMessage = { readonly body: string; readonly title: string; readonly url: string };

/** The one call this service makes on the library; a spec swaps it for a double through `PUSH_SENDER`. */
export type PushSender = (
  subscription: { endpoint: string; keys: { auth: string; p256dh: string } },
  payload: string,
  options: RequestOptions
) => Promise<SendResult>;

/** Optional provider for the sender; absent, the service uses web-push's own. */
export const PUSH_SENDER = Symbol('PUSH_SENDER');

type Vapid = { readonly privateKey: string; readonly publicKey: string; readonly subject: string };

/**
 * Sends a message to the browsers somebody subscribed (`0054`), over Web Push,
 * signed with the VAPID keys that identify this server to the push services.
 *
 * Without all three keys it is unconfigured, like mail without SMTP: nothing is
 * sent, and the profile offers no switch for it.
 */
@Injectable()
export class PushService {
  private readonly logger = new Logger(PushService.name);

  private readonly sender: PushSender;

  constructor(
    @Inject(ENV) private readonly env: Env,
    @Optional() @Inject(PUSH_SENDER) sender?: PushSender
  ) {
    this.sender = sender ?? sendNotification;
  }

  get configured(): boolean {
    return this.vapid !== null;
  }

  /** The key a browser subscribes with — public by design. Null when push is not set up. */
  get publicKey(): string | null {
    return this.vapid?.publicKey ?? null;
  }

  private get vapid(): Vapid | null {
    const { VAPID_PRIVATE_KEY: privateKey, VAPID_PUBLIC_KEY: publicKey, VAPID_SUBJECT: subject } = this.env;

    return privateKey && publicKey && subject ? { privateKey, publicKey, subject } : null;
  }

  /** One message to each browser. Resolves to how many accepted it, and never throws. */
  async send(targets: readonly PushTarget[], message: PushMessage): Promise<number> {
    const vapid = this.vapid;

    if (!vapid || targets.length === 0) {
      return 0;
    }

    const payload = JSON.stringify(message);
    let delivered = 0;

    for (const target of targets) {
      try {
        await this.sender({ endpoint: target.endpoint, keys: { auth: target.auth, p256dh: target.p256dh } }, payload, {
          TTL: TIME_TO_LIVE_SECONDS,
          vapidDetails: vapid
        });
        delivered += 1;
      } catch (error: unknown) {
        await this.refused(target, error);
      }
    }

    return delivered;
  }

  /**
   * A 404 or a 410 is the push service saying the subscription is gone — the
   * app was removed, or permission withdrawn — and it will never deliver again,
   * so the row goes. Anything else may work tomorrow, and the log says what.
   */
  private async refused(target: PushTarget, error: unknown): Promise<void> {
    const status = typeof error === 'object' && error !== null && 'statusCode' in error ? Number(error.statusCode) : undefined;

    if (status === 404 || status === 410) {
      await NotificationController.dropPushSubscription(target.endpoint).catch(() => undefined);

      return;
    }

    this.logger.warn(`Push refused for one browser: ${status ?? (error instanceof Error ? error.message : 'unknown')}`);
  }
}
