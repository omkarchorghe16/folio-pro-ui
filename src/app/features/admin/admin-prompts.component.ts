import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { PromptSummary } from '../../core/admin/prompt.models';
import { PromptService } from '../../core/admin/prompt.service';
import { PromptDialogComponent } from './prompt-dialog.component';

/** Admin page section: one card per AI analysis prompt, whose Edit button opens it in a popup. */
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
          <li class="prompt-card">
            <span class="prompt-icon" aria-hidden="true">✦</span>
            <h3>{{ prompt.title }}</h3>
            <p class="prompt-state" [class.edited]="prompt.saved">
              {{ prompt.saved ? 'Edited ' + (prompt.updatedAt | date:'medium') : 'From the prompt file' }}</p>
            <button type="button" class="research-button prompt-edit" (click)="selected.set(prompt)" aria-haspopup="dialog"
              [attr.aria-label]="'Edit ' + prompt.title"><span aria-hidden="true">✎</span> Edit</button>
          </li>
        }
      </ul>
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
