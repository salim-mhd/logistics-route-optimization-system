import { EventEmitter } from 'events';

class DomainEventBus extends EventEmitter {
  constructor() {
    super();
    this.setMaxListeners(50);
  }

  publish(event: string, payload: Record<string, unknown>): void {
    this.emit(event, payload);
  }
}

export const eventBus = new DomainEventBus();
