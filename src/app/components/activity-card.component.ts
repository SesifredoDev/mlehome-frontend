import { DatePipe, NgFor, NgIf, TitleCasePipe } from "@angular/common";
import { Component, EventEmitter, Input, Output } from "@angular/core";
import { IonicModule } from "@ionic/angular";

import { DiaryEntry } from "../models";
import { roundHours, subjectLabels } from "../data/mock-data";

@Component({
  selector: "app-activity-card",
  standalone: true,
  imports: [DatePipe, IonicModule, NgFor, NgIf, TitleCasePipe],
  template: `
    <ion-card class="activity-card" button="true" (click)="entrySelected.emit(entry._id)">
      <ion-card-content>
        <div class="activity-title-row">
          <div>
            <h3>{{ entry.title }}</h3>
            <ion-note>{{ entry.occurredAt | date: "EEE d MMM, HH:mm" }}</ion-note>
          </div>
          <ion-badge color="secondary">{{ hoursLabel() }}</ion-badge>
        </div>

        <p class="muted" *ngIf="entry.description">{{ entry.description }}</p>

        <div class="chip-row">
          <ion-chip color="primary">{{ subjectLabel() }}</ion-chip>
          <ion-chip *ngIf="entry.location">
            <ion-icon name="location-outline"></ion-icon>
            <ion-label>{{ entry.location }}</ion-label>
          </ion-chip>
          <ion-chip>
            <ion-icon name="time-outline"></ion-icon>
            <ion-label>{{ entry.createdByRole | titlecase }}</ion-label>
          </ion-chip>
          <ion-chip *ngFor="let tag of entry.curriculumTags">
            <ion-label>{{ tag.keyStage || "Curriculum" }} {{ tag.topic || tag.subject }}</ion-label>
          </ion-chip>
        </div>
      </ion-card-content>
    </ion-card>
  `
})
export class ActivityCardComponent {
  @Input({ required: true }) entry!: DiaryEntry;
  @Output() entrySelected = new EventEmitter<string>();

  subjectLabel(): string {
    if (this.entry.subject === "other" && this.entry.customSubject?.trim()) {
      return this.entry.customSubject.trim();
    }

    return subjectLabels[this.entry.subject] ?? this.entry.subject;
  }

  hoursLabel(): string {
    return `${roundHours(this.entry.durationMinutes)}h`;
  }
}
