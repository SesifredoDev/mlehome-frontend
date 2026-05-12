import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { Router, RouterModule } from "@angular/router";
import { IonicModule } from "@ionic/angular";
import { firstValueFrom } from "rxjs";

import { subjectOptions } from "../../data/mock-data";
import { Subject } from "../../models";
import { ApiService } from "../../services/api.service";
import { AuthService } from "../../services/auth.service";
import { StudentContextService } from "../../services/student-context.service";

@Component({
  selector: "app-add-entry-page",
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule, RouterModule],
  templateUrl: "./add-entry.page.html",
  styleUrl: "./add-entry.page.css"
})
export class AddEntryPage implements OnInit {
  readonly subjects = subjectOptions;
  title = "";
  subject: Subject = "maths";
  durationMinutes = 60;
  occurredAtLocal = this.nowForInput();
  location = "";
  description = "";
  shareWithTutor = true;
  isSaving = false;
  childCanLogEntries = true;
  errorMessage = "";

  constructor(
    private readonly api: ApiService,
    private readonly auth: AuthService,
    private readonly studentContext: StudentContextService,
    private readonly router: Router
  ) {}

  ngOnInit(): void {
    void this.loadChildPermissions();
  }

  async save(): Promise<void> {
    this.errorMessage = "";

    if (!this.title.trim()) {
      this.errorMessage = "A title is required.";
      return;
    }

    if (!this.childCanLogEntries) {
      this.errorMessage = "This child account is connected as view-only.";
      return;
    }

    const studentId = this.studentContext.currentStudentId();

    if (!studentId) {
      this.errorMessage =
        this.auth.account()?.role === "tutor"
          ? "Select a student from the tutor dashboard before logging work."
          : "Link a child account from Settings before logging work.";
      return;
    }

    this.isSaving = true;

    try {
      await this.auth.withAccessToken((token) =>
        firstValueFrom(
          this.api.createDiaryEntry(token, {
            studentId,
            title: this.title.trim(),
            subject: this.subject,
            durationMinutes: Number(this.durationMinutes),
            occurredAt: new Date(this.occurredAtLocal).toISOString(),
            location: this.location || undefined,
            description: this.description || undefined,
            tutorAccountId: this.auth.account()?.role === "tutor" ? this.auth.account()?._id : undefined,
            evidence: [],
            curriculumTags: [
              {
                keyStage: "KS3",
                subject: this.subject,
                topic: this.title.trim(),
                confidence: 0.6
              }
            ],
            shareWithTutorIds: []
          })
        )
      );

      await this.router.navigateByUrl("/app/diary");
    } catch (error) {
      this.errorMessage = this.auth.readError(error);
    } finally {
      this.isSaving = false;
    }
  }

  private nowForInput(): string {
    const date = new Date(Date.now() - new Date().getTimezoneOffset() * 60000);
    return date.toISOString().slice(0, 16);
  }

  backHref(): string {
    return this.auth.account()?.role === "tutor" ? "/app/tutor" : "/app/home";
  }

  currentLearnerName(): string {
    return this.studentContext.currentProfile()?.name || "No student selected";
  }

  private async loadChildPermissions(): Promise<void> {
    if (this.auth.account()?.role !== "child") {
      return;
    }

    try {
      const response = await this.auth.withAccessToken((token) =>
        firstValueFrom(this.api.listChildLinks(token))
      );
      const activeLink = response.data.find((link) => link.status === "active" && link.studentId);

      if (activeLink) {
        this.studentContext.selectChildLink(activeLink);
        this.childCanLogEntries = activeLink.canLogEntries;
      } else {
        this.childCanLogEntries = false;
        this.errorMessage = "Connect this child account to a parent from Settings before logging work.";
      }
    } catch (error) {
      this.errorMessage = this.auth.readError(error);
    }
  }
}
