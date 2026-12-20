import { ChangeDetectionStrategy, Component, ElementRef, effect, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IOS_TODO, TodoGroup, WEB_TODO } from '../../core/admin/todo-items';
import { PreferencesService } from '../../core/preferences/preferences.service';
import { ShellComponent } from '../../shared/components/shell/shell.component';
import { BadgeComponent } from '../../shared/ui/badge.component';
import { DataColumn, DataTableComponent } from '../../shared/ui/data-table.component';
import { UnusedEndpointsComponent } from './unused-endpoints.component';

/**
 * Architecture (admin only): the diagram page `public/architecture/index.html` inside the app shell (same tab, so Back
 * works), then the pending work of the web app and the iOS app and the endpoints this app does not call. The diagram file
 * stays a self-contained page that also opens on its own; here it takes the theme of the app and the height of its content.
 */
@Component({
  selector: 'app-admin-architecture-page',
  standalone: true,
  imports: [BadgeComponent, DataTableComponent, RouterLink, ShellComponent, UnusedEndpointsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-architecture-page.component.html',
  styleUrl: './admin-architecture-page.component.scss',
})
export class AdminArchitecturePageComponent {
  readonly sections: { id: string; title: string; note: string; groups: TodoGroup[] }[] = [
    {
      id: 'pending-web',
      title: 'Web app: pending work',
      note: 'From docs/long-term-todo.md. Nothing here is built yet.',
      groups: WEB_TODO,
    },
    {
      id: 'pending-ios',
      title: 'iOS app: pending work',
      note: "From the iOS repository's docs/roadmap.md. The iOS app is not being worked on from here.",
      groups: IOS_TODO,
    },
  ];
  readonly columns: DataColumn[] = [
    { key: 'item', label: 'Item' },
    { key: 'detail', label: 'What it means or what to do' },
  ];
  readonly height = signal(900);

  private readonly frame = viewChild<ElementRef<HTMLIFrameElement>>('diagram');
  private readonly preferences = inject(PreferencesService);
  private observer: ResizeObserver | null = null;

  constructor() {
    // The diagram follows the app's theme (the light and dark switch), not the browser's.
    effect(() => {
      const theme = this.preferences.theme();
      const root = this.frame()?.nativeElement.contentDocument?.documentElement;
      if (root) {
        root.dataset['theme'] = theme === 'LIGHT' ? 'light' : 'dark';
      }
    });
  }

  /** Once the diagram has loaded: gives it the app's theme and grows the frame to the page's height as it draws. */
  fitDiagram(): void {
    const frame = this.frame()?.nativeElement;
    const doc = frame?.contentDocument;
    if (!frame || !doc) {
      return;
    }
    doc.documentElement.dataset['theme'] = this.preferences.theme() === 'LIGHT' ? 'light' : 'dark';
    this.observer?.disconnect();
    // In the next frame, so a resize notification never causes another one in the same frame.
    const measure = () => requestAnimationFrame(() => this.height.set(Math.ceil(doc.documentElement.scrollHeight) + 8));
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      this.observer = new ResizeObserver(measure);
      this.observer.observe(doc.body);
    }
  }
}
