import { EventEmitter } from 'node:events';

export class LogBus extends EventEmitter {
  emitLog(entry) {
    this.emit('log', entry);
  }

  emitCleared() {
    this.emit('cleared');
  }
}
