import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { IonicModule, RefresherCustomEvent } from "@ionic/angular";
import { firstValueFrom } from "rxjs";

import { MetricCardComponent } from "../../components/metric-card.component";
import { roundHours, subjectLabels } from "../../data/mock-data";
import { DiaryStats } from "../../models";
import { ApiService } from "../../services/api.service";
import { AuthService } from "../../services/auth.service";
import { StudentContextService } from "../../services/student-context.service";

@Component({
  selector: "app-stats-page",
  standalone: true,
  imports: [CommonModule, IonicModule, MetricCardComponent],
  templateUrl: "./stats.page.html",
  styleUrl: "./stats.page.css"
})
export class StatsPage implements OnInit {
  stats: DiaryStats;
  errorMessage = "";
  needsChildLink = false;

  constructor(
    private readonly api: ApiService,
    private readonly auth: AuthService,
    private readonly studentContext: StudentContextService
  ) {
    this.stats = this.studentContext.emptyStats();
  }

  ngOnInit(): void {
    void this.load();
  }

  async refresh(event: RefresherCustomEvent): Promise<void> {
    await this.load();
    event.target.complete();
  }

  tutorHours(): number {
    return roundHours(this.stats.externalTutorMinutes);
  }

  progressWidth(minutes: number): number {
    const max = Math.max(...this.stats.subjectBreakdown.map((subject) => subject.minutes), 1);
    return Math.max(8, Math.round((minutes / max) * 100));
  }

  subjectLabel(subject: string): string {
    return subjectLabels[subject as keyof typeof subjectLabels] ?? subject;
  }

  private async load(): Promise<void> {
    this.errorMessage = "";
    this.needsChildLink = false;
    const studentId = this.studentContext.currentStudentId();

    if (!studentId) {
      this.stats = this.studentContext.emptyStats("");
      this.needsChildLink = true;
      return;
    }

    try {
      const response = await this.auth.withAccessToken((token) =>
        firstValueFrom(this.api.getDiaryStats(token, studentId))
      );
      this.stats = response.data;
    } catch (error) {
      this.stats = this.studentContext.emptyStats();
      this.errorMessage = this.auth.readError(error);
    }
  }
}
