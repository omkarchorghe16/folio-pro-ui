import { ChangeDetectionStrategy, Component } from '@angular/core';
import { API_COVERAGE, unusedEndpoints } from '../../core/admin/api-coverage';

/** One table per backend: its endpoints that no screen of this web app calls (`core/admin/api-coverage.ts`). */
@Component({
  selector: 'app-unused-endpoints',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (entry of coverage; track entry.label) {
      <div class="card unused-endpoints" tabindex="0" role="group" [attr.aria-label]="entry.label + ' unused endpoints table'">
        <h3>{{ entry.label }}: {{ entry.unused.length }} of {{ entry.endpoints.length }} not called</h3>
        <table>
          <caption class="visually-hidden">
            {{
              entry.label
            }}
            endpoints with no caller in the web app
          </caption>
          <thead>
            <tr>
              <th scope="col">Method</th>
              <th scope="col">Endpoint</th>
              <th scope="col">What it does</th>
              <th scope="col">Why it is not called</th>
            </tr>
          </thead>
          <tbody>
            @for (endpoint of entry.unused; track endpoint.method + endpoint.path) {
              <tr>
                <td>{{ endpoint.method }}</td>
                <td>
                  <code>{{ endpoint.path }}</code>
                </td>
                <td>{{ endpoint.summary }}</td>
                <td>{{ endpoint.note }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    }
  `,
  styles: `
    .unused-endpoints {
      overflow-x: auto;
      padding: 0;
    }
    .unused-endpoints h3 {
      margin: 0;
      padding: 14px 14px 4px;
      font-size: 0.95rem;
    }
    .unused-endpoints + .unused-endpoints {
      margin-top: 14px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.78rem;
    }
    th,
    td {
      padding: 10px 14px;
      border-bottom: 1px solid var(--color-border);
      text-align: left;
      vertical-align: top;
    }
    th {
      color: var(--color-text-muted);
      font-weight: 600;
    }
    code {
      color: var(--color-text);
      font-size: 0.74rem;
      overflow-wrap: anywhere;
    }
    .visually-hidden {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  `,
})
export class UnusedEndpointsComponent {
  /** Per backend: how many endpoints it has and which of them no screen calls. */
  readonly coverage = API_COVERAGE.map((entry) => ({ ...entry, unused: unusedEndpoints(entry.endpoints) }));
}
