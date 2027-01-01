import { Injectable } from '@angular/core';
import { browserStore } from './browser-store';

/** The sections of a page the person closed, kept in this browser. Provide it on the page. */
@Injectable()
export class CollapsedSections {
  private readonly store = browserStore<Record<string, boolean>>('collapsed-sections', {});

  isOpen(name: string): boolean {
    return !this.store.value()[name];
  }

  toggle(name: string): void {
    this.store.update((closed) => ({ ...closed, [name]: !closed[name] }));
  }
}
