import { CommonModule } from "@angular/common";
import { Component } from "@angular/core";
import { IonicModule } from "@ionic/angular";
import { firstValueFrom } from "rxjs";

import { ApiService } from "../../services/api.service";
import { AuthService } from "../../services/auth.service";
import { StudentContextService } from "../../services/student-context.service";

@Component({
  selector: "app-reports-page",
  standalone: true,
  imports: [CommonModule, IonicModule],
  templateUrl: "./reports.page.html",
  styleUrl: "./reports.page.css"
})
export class ReportsPage {
  reportTitle = "";
  reportSubtitle = "";
  reportPreview = "";
  errorMessage = "";
  isGenerating = false;

  constructor(
    private readonly api: ApiService,
    private readonly auth: AuthService,
    private readonly studentContext: StudentContextService
  ) {}

  async generateEducationDiary(): Promise<void> {
    await this.generateReport("Guardian education diary", async (token) => {
      const studentId = this.studentContext.currentStudentId();

      if (!studentId) {
        throw new Error("Link a child account before generating reports.");
      }

      const response = await firstValueFrom(this.api.getEducationDiaryReport(token, studentId, {
        includeImages: false
      }));
      return response.data;
    });
  }

  async generateTutorStats(): Promise<void> {
    await this.generateReport("Tutor statistics", async (token) => {
      const studentId = this.studentContext.currentStudentId();

      if (!studentId) {
        throw new Error("Link a child account before generating reports.");
      }

      const response = await firstValueFrom(
        this.api.getTutorStatsReport(token, studentId)
      );
      return response.data;
    });
  }

  private async generateReport(
    title: string,
    loader: (token: string) => Promise<unknown>
  ): Promise<void> {
    this.isGenerating = true;
    this.errorMessage = "";

    try {
      const data = await this.auth.withAccessToken(loader);
      this.showReport(title, "Generated from the API.", data);
    } catch (error) {
      this.reportTitle = "";
      this.reportSubtitle = "";
      this.reportPreview = "";
      this.errorMessage = error instanceof Error ? error.message : this.auth.readError(error);
    } finally {
      this.isGenerating = false;
    }
  }

  private showReport(title: string, subtitle: string, data: unknown): void {
    this.reportTitle = title;
    this.reportSubtitle = subtitle;
    this.reportPreview = JSON.stringify(data, null, 2);
  }
}
