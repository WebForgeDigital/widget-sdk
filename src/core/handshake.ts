import { WidgetError } from '../types/error';

export type HandshakeState = 'idle' | 'pending' | 'resolved' | 'rejected' | 'cancelled';

export const DEFAULT_HANDSHAKE_TIMEOUT = 10_000;

export class WidgetHandshake {
  private current: HandshakeState = 'idle';

  private timer: ReturnType<typeof setTimeout> | undefined;

  private resolvePromise: (() => void) | undefined;

  private rejectPromise: ((error: WidgetError) => void) | undefined;

  constructor(private readonly timeout = DEFAULT_HANDSHAKE_TIMEOUT) {
    if (!Number.isFinite(timeout) || timeout <= 0 || timeout > 120_000) {
      throw new WidgetError(
        'INVALID_OPTIONS',
        'Handshake timeout must be between 1 and 120000 ms.',
      );
    }

    if (!Number.isInteger(timeout)) {
      throw new WidgetError('INVALID_OPTIONS', 'Handshake timeout must be an integer.');
    }
  }

  get state(): HandshakeState {
    return this.current;
  }

  get isPending(): boolean {
    return this.current === 'pending';
  }

  start(): Promise<void> {
    if (this.current !== 'idle') {
      throw new WidgetError('INVALID_STATE', 'Handshake has already been started or cancelled.');
    }

    this.current = 'pending';

    return new Promise<void>((resolve, reject) => {
      this.resolvePromise = resolve;
      this.rejectPromise = reject;

      this.timer = setTimeout(() => {
        this.reject(
          new WidgetError(
            'HANDSHAKE_TIMEOUT',
            `Widget did not become ready within ${this.timeout} ms.`,
          ),
        );
      }, this.timeout);
    });
  }

  resolve(): boolean {
    if (!this.isPending) {
      return false;
    }

    const resolve = this.resolvePromise;

    this.current = 'resolved';
    this.cleanup();

    resolve?.();

    return true;
  }

  reject(error: WidgetError): boolean {
    if (!this.isPending) {
      return false;
    }

    const reject = this.rejectPromise;

    this.current = 'rejected';
    this.cleanup();

    reject?.(error);

    return true;
  }

  cancel(): boolean {
    if (this.current === 'idle') {
      this.current = 'cancelled';
      return true;
    }

    if (!this.isPending) {
      return false;
    }

    const reject = this.rejectPromise;

    this.current = 'cancelled';
    this.cleanup();

    reject?.(new WidgetError('DESTROYED', 'Widget handshake was cancelled.'));

    return true;
  }

  private cleanup(): void {
    if (this.timer !== undefined) {
      clearTimeout(this.timer);
      this.timer = undefined;
    }

    this.resolvePromise = undefined;
    this.rejectPromise = undefined;
  }
}
