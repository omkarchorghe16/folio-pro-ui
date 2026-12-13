import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { PromptSummary } from '../../core/models/prompt.models';
import { PromptService } from '../../core/services/prompt.service';
import { PromptDialogComponent } from './prompt-dialog.component';

/** Admin page section: one button per AI analysis prompt, opening it in a popup. */
@Component({
  selector: 'app-admin-prompts',
  standalone: true,
  imports: [DatePipe, PromptDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section aria-labelledby="group-prompts">
      <h2 id="group-prompts">AI prompts</h2>
      <p class="research-note">The prompts of the AI analyses. A change applies to new analyses; saved ones change only with Fetch new.</p>
      @if (error()) {
        <p class="research-error" role="alert">{{ error() }} <button type="button" class="research-button" (click)="load()">Retry</button></p>
      }
      <ul>
        @for (prompt of prompts(); track prompt.key) {
          <li>
            <button type="button" class="card" (click)="selected.set(prompt)" aria-haspopup="dialog">
              <strong>{{ prompt.title }}</strong>
              <span>{{ prompt.description }}</span>
              <span>{{ prompt.saved ? 'Edited ' + (prompt.updatedAt | date:'medium') : 'From the prompt file' }}</span>
            </button>
          </li>
        }
      </ul>
      @if (selected(); as prompt) {
        <app-prompt-dialog [summary]="prompt" (closed)="selected.set(null)" (changed)="load()" />
      }
    </section>
  `,
  styles: [`
    section { margin-bottom:28px; }
    h2 { margin:0 0 5px; font-size:1.05rem; }
    ul { display:grid; grid-template-columns:repeat(auto-fill,minmax(240px,1fr)); gap:14px; margin:0; padding:0; list-style:none; }
    li { display:grid; }
    button.card { display:grid; gap:6px; align-content:start; padding:16px; color:var(--text); text-align:left; }
    button.card:hover { border-color:var(--primary); }
    span { color:var(--muted); font-size:.76rem; }
  `],
})
export class AdminPromptsComponent implements OnInit {
  readonly prompts = signal<PromptSummary[]>([]);
  readonly selected = signal<PromptSummary | null>(null);
  readonly error = signal('');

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
