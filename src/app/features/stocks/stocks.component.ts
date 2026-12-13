import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { StockAsset } from '../../core/portfolio/wealth.models';
import { WealthService } from '../../core/portfolio/wealth.service';
import { ShellComponent } from '../../shared/components/shell/shell.component';

@Component({
  selector: 'app-stocks',
  standalone: true,
  imports: [CommonModule, ShellComponent],
  templateUrl: './stocks.component.html',
  styles: [
    `
      .panel-block { padding: 22px; }
      .panel-header { margin-bottom: 18px; }
      .panel-header h3 { margin:8px 0 0; font-size:1.3rem; }
      .sector-list, .quality-list { display:grid; gap:12px; }
      .sector-list div, .quality-list div { display:flex; justify-content:space-between; background: rgba(148,163,184,.04); padding: 12px 14px; border-radius:12px; }
      .sector-list span, .quality-list span { color: var(--muted); }
    `,
  ],
})
export class StocksComponent implements OnInit {
  stocks: StockAsset[] = [];

  constructor(private readonly wealthService: WealthService) {}

  ngOnInit(): void {
    this.stocks = this.wealthService.getTopStocks();
  }
}
