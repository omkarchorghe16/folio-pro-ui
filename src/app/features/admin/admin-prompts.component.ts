import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { PromptSummary } from '../../core/admin/prompt.models';
import { PromptService } from '../../core/admin/prompt.service';
import { PromptDialogComponent } from './prompt-dialog.component';
import { AppDatePipe } from '../../shared/pipes/app-date.pipe';

/** The groups of the prompts, in display order; a prompt whose key is in none of them goes to Other. */
const GROUPS: { title: string; keys: string[] }[] = [
  { title: 'Stocks', keys: ['stock-analysis', 'sector-analysis', 'ipo-analysis', 'screener'] },
  { title: 'ETFs', keys: ['etf-analysis', 'etf-type-analysis'] },
  { title: 'Mutual funds', keys: ['mf-category-analysis', 'mf-fund-analysis'] },
  { title: 'Crypto', keys: ['crypto-analysis'] },
];

/** Admin page section: one card per AI analysis prompt, grouped by asset type, whose Edit button opens it in a popup. */
@Component({
  selector: 'app-admin-prompts',
  standalone: true,
  imports: [AppDatePipe, PromptDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section aria-labelledby="group-prompts">
      <h2 id="group-prompts">AI prompts</h2>
      <p class="research-note">The prompts of the AI analyses. A change applies to new analyses; saved ones change only with Fetch new.</p>
      @if (error()) {
        <p class="research-error" role="alert">
          {{ error() }} <button type="button" class="research-button" (click)="load()">Retry</button>
        </p>
      }
      @for (group of groups(); track group.title) {
        <section class="prompt-group" [attr.aria-labelledby]="'prompt-group-' + $index">
          <h3 class="group-title" [id]="'prompt-group-' + $index">{{ group.title }}</h3>
          <ul>
            @for (prompt of group.prompts; track prompt.key) {
              <li class="prompt-card">
                <span class="prompt-icon" aria-hidden="true">✦</span>
                <h4>{{ prompt.title }}</h4>
                <p class="prompt-state" [class.edited]="prompt.saved">
                  {{ prompt.saved ? 'Edited ' + (prompt.updatedAt | appDate: 'dateTime') : 'From the prompt file' }}
                </p>
                <button
                  type="button"
                  class="research-button prompt-edit"
                  (click)="selected.set(prompt)"
                  aria-haspopup="dialog"
                  [attr.aria-label]="'Edit ' + prompt.title"
                >
                  <span aria-hidden="true">✎</span> Edit
                </button>
              </li>
            }
          </ul>
        </section>
      }
      @if (selected(); as prompt) {
        <app-prompt-dialog [summary]="prompt" (closed)="selected.set(null)" (changed)="load()" />
      }
    </section>
  `,
  styleUrl: './admin-prompts.component.scss',
})
export class AdminPromptsComponent implements OnInit {
  readonly prompts = signal<PromptSummary[]>([]);
  readonly selected = signal<PromptSummary | null>(null);
  readonly error = signal('');
  readonly groups = computed(() => {
    const prompts = this.prompts();
    const grouped = GROUPS.map((group) => ({
      title: group.title,
      prompts: group.keys.flatMap((key) => prompts.filter((prompt) => prompt.key === key)),
    }));
    const known = new Set(GROUPS.flatMap((group) => group.keys));
    grouped.push({ title: 'Other', prompts: prompts.filter((prompt) => !known.has(prompt.key)) });
    return grouped.filter((group) => group.prompts.length > 0);
  });

  private readonly promptService = inject(PromptService);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.error.set('');
    this.promptService.getPrompts().subscribe({
      next: (prompts) => this.prompts.set(prompts),
      error: () => this.error.set('The AI prompts could not be loaded. Check that folio-market-feed-svc (port 8082) is running.'),
    });
  }
}
