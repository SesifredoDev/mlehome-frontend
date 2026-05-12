import { CommonModule } from "@angular/common";
import { Component, Input } from "@angular/core";
import { IonicModule } from "@ionic/angular";

@Component({
  selector: "app-metric-card",
  standalone: true,
  imports: [CommonModule, IonicModule],
  template: `
    <ion-card class="metric-card">
      <span class="stat-label">{{ label }}</span>
      <span class="stat-value">{{ value }}</span>
      <p class="muted" *ngIf="caption">{{ caption }}</p>
    </ion-card>
  `
})
export class MetricCardComponent {
  @Input({ required: true }) label = "";
  @Input({ required: true }) value: string | number = "";
  @Input() caption = "";
}
