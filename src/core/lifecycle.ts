import type { WidgetState } from '../types/widget';
import { WidgetError } from '../types/error';

const TRANSITIONS: Record<WidgetState, readonly WidgetState[]> = {
  idle: ['mounting', 'destroyed'],
  mounting: ['ready', 'error', 'destroyed'],
  ready: ['error', 'destroyed'],
  error: ['destroyed'],
  destroyed: [],
};

export class WidgetLifecycle {
  private current: WidgetState = 'idle';

  get state(): WidgetState {
    return this.current;
  }

  get isDestroyed(): boolean {
    return this.current === 'destroyed';
  }

  get isReady(): boolean {
    return this.current === 'ready';
  }

  canTransition(next: WidgetState): boolean {
    return TRANSITIONS[this.current].includes(next);
  }

  transition(next: WidgetState): void {
    if (!this.canTransition(next)) {
      throw new WidgetError(
        this.isDestroyed ? 'DESTROYED' : 'INVALID_STATE',
        `Invalid lifecycle transition: ${this.current} -> ${next}`,
      );
    }

    this.current = next;
  }

  destroy(): void {
    if (!this.isDestroyed) {
      this.transition('destroyed');
    }
  }
}
