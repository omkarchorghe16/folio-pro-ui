import { Signal, signal } from '@angular/core';
import { currentUserId } from '../../core/auth/current-user';

export interface BrowserStore<T> {
  readonly value: Signal<T>;
  update(change: (value: T) => T): void;
}

/** A value kept in this browser for the signed-in account. It does not follow the person to another browser. */
export function browserStore<T extends object>(name: string, initial: T): BrowserStore<T> {
  const key = `folio.${name}.${currentUserId()}`;
  const value = signal(read(key, initial));
  return {
    value: value.asReadonly(),
    update: (change) => {
      value.update(change);
      globalThis.localStorage?.setItem(key, JSON.stringify(value()));
    },
  };
}

function read<T extends object>(key: string, initial: T): T {
  try {
    return { ...initial, ...(JSON.parse(globalThis.localStorage?.getItem(key) ?? '{}') as Partial<T>) };
  } catch {
    return initial;
  }
}
