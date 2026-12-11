import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Shows that the app is waiting: for the saved analysis to load, for the request to reach the backend, or for a
 * provider (Gemini or Groq) to write. A spinner and a moving bar, with the text for screen readers and users.
 */
@Component({
  selector: 'app-ai-progress',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="ai-progress" role="status" aria-live="polite">
      <span class="ai-spinner" aria-hidden="true"></span>
      <div class="ai-text">
        <strong>{{ title() }}</strong>
        @if (hint()) { <span class="ai-hint">{{ hint() }}</span> }
        <span class="ai-bar" aria-hidden="true"></span>
      </div>
    </div>
  `,
  styles: [`
    .ai-progress { display:flex; align-items:center; gap:14px; margin:0 0 14px; padding:12px 14px; border:1px solid var(--border); border-radius:10px; background:var(--panel-raised); }
    .ai-spinner { flex:none; width:22px; height:22px; border:3px solid var(--border); border-top-color:var(--primary); border-radius:50%; animation:ai-spin .8s linear infinite; }
    .ai-text { display:flex; flex-direction:column; gap:4px; flex:1; min-width:0; font-size:.82rem; }
    .ai-hint { color:var(--muted); font-size:.74rem; line-height:1.4; }
    .ai-bar { position:relative; display:block; height:4px; margin-top:4px; overflow:hidden; border-radius:99px; background:var(--border); }
    .ai-bar::after { content:''; position:absolute; inset:0 auto 0 0; width:35%; border-radius:99px; background:var(--primary); animation:ai-slide 1.4s ease-in-out infinite; }
    @keyframes ai-spin { to { transform:rotate(360deg); } }
    @keyframes ai-slide { 0% { left:-35%; } 100% { left:100%; } }
    @media (prefers-reduced-motion: reduce) {
      .ai-spinner { animation-duration:2.4s; }
      .ai-bar::after { animation:none; width:100%; opacity:.5; }
    }
  `],
})
export class AiProgressComponent {
  readonly title = input.required<string>();
  readonly hint = input('');
}
