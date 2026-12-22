import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { AI_PROVIDER_NAMES, AiProvider } from '../../core/sectors/sector-research.models';
import { BadgeComponent } from './badge.component';

/** The name of an AI provider; Claude carries a Paid badge, because each of its requests costs money. */
@Component({
  selector: 'app-ai-provider-name',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BadgeComponent],
  template: `{{ names[provider()] }}
    @if (provider() === 'CLAUDE') {
      <app-badge tone="warning">Paid</app-badge>
    }`,
})
export class AiProviderNameComponent {
  readonly provider = input.required<AiProvider>();
  protected readonly names = AI_PROVIDER_NAMES;
}
