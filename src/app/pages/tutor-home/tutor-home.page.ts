import { CommonModule } from "@angular/common";
import { Component } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { Router, RouterModule } from "@angular/router";
import { IonicModule, RefresherCustomEvent } from "@ionic/angular";
import { firstValueFrom } from "rxjs";

import { MetricCardComponent } from "../../components/metric-card.component";
import { roundHours } from "../../data/mock-data";
import { DiaryStats, TutorStudent } from "../../models";
import { ApiService } from "../../services/api.service";
import { AuthService } from "../../services/auth.service";
import { StudentContextService } from "../../services/student-context.service";

@Component({
  selector: "app-tutor-home-page",
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule, MetricCardComponent, RouterModule],
  templateUrl: "./tutor-home.page.html",
  styleUrl: "./tutor-home.page.css"
})
export class TutorHomePage {
  selectedStats: DiaryStats;
  selectedStudent: TutorStudent | null = null;
  selectedStudentId = "";
  students: TutorStudent[] = [];
  linkCode = "";
  linkMessage = "";
  errorMessage = "";

  constructor(
    private readonly api: ApiService,
    readonly auth: AuthService,
    private readonly studentContext: StudentContextService,
    private readonly router: Router
  ) {
    this.selectedStats = this.studentContext.emptyStats();
  }

  ionViewWillEnter(): void {
    void this.load();
  }

  async refresh(event: RefresherCustomEvent): Promise<void> {
    await this.load();
    event.target.complete();
  }

  tutorHours(): number {
    return roundHours(this.selectedStats.externalTutorMinutes);
  }

  selectedStudentDetail(): string {
    if (!this.selectedStudent) {
      return "Select a linked student to view summary information.";
    }

    return [
      this.selectedStudent.age !== undefined ? `Age ${this.selectedStudent.age}` : "",
      this.selectedStudent.keyStage,
      this.selectedStudent.year
    ].filter(Boolean).join(" - ") || "No year set";
  }

  canLogSelectedStudent(): boolean {
    return Boolean(this.selectedStudent?.scopes.includes("entries:create"));
  }

  selectStudent(student: TutorStudent): void {
    this.errorMessage = "";
    this.selectedStudent = student;
    this.selectedStudentId = student.id;
    this.studentContext.saveProfile({
      id: student.id,
      name: student.name,
      keyStage: student.keyStage || "",
      year: student.year || "",
      age: student.age
    });
    void this.loadStatsForSelectedStudent();
  }

  selectStudentById(studentId: string): void {
    const student = this.students.find((candidate) => candidate.id === studentId);

    if (student) {
      this.selectStudent(student);
    }
  }

  openSelectedDiary(): void {
    if (this.selectedStudent) {
      this.openDiary(this.selectedStudent);
    }
  }

  openDiary(student: TutorStudent): void {
    this.selectStudent(student);
    void this.router.navigateByUrl("/app/diary");
  }

  startLogActivity(student = this.selectedStudent): void {
    if (!student) {
      this.errorMessage = "Select a linked student before logging activity.";
      return;
    }

    if (!student.scopes.includes("entries:create")) {
      this.errorMessage = "This tutor link does not allow activity logging.";
      return;
    }

    this.selectStudent(student);
    void this.router.navigateByUrl("/app/add");
  }

  async activateStudentCode(): Promise<void> {
    this.errorMessage = "";
    this.linkMessage = "";

    if (!this.linkCode.trim()) {
      this.errorMessage = "Enter a student link first.";
      return;
    }

    try {
      const response = await this.auth.withAccessToken((token) =>
        firstValueFrom(this.api.activateStudentLink(token, this.linkCode.trim()))
      );
      this.linkMessage = `Linked ${response.data.studentId}.`;
      this.linkCode = "";
      await this.load();
    } catch (error) {
      this.errorMessage = this.auth.readError(error);
    }
  }

  private async load(): Promise<void> {
    this.errorMessage = "";

    try {
      const response = await this.auth.withAccessToken((token) =>
        firstValueFrom(this.api.getTutorStudents(token))
      );
      this.students = response.data.map((student) => ({
        id: student.studentId,
        code: student.activatedAt ? `Active ${new Date(student.activatedAt).toLocaleDateString()}` : "Active",
        name: student.studentName || student.studentId,
        parentName: student.scopes.join(", "),
        age: student.age,
        keyStage: student.keyStage,
        year: student.year,
        scopes: student.scopes,
        activatedAt: student.activatedAt
      }));

      const previousStudentId = this.selectedStudent?.id || this.studentContext.currentStudentId();
      const nextSelectedStudent =
        this.students.find((student) => student.id === previousStudentId) ?? this.students[0] ?? null;

      if (nextSelectedStudent) {
        this.selectedStudent = nextSelectedStudent;
        this.selectedStudentId = nextSelectedStudent.id;
        this.studentContext.saveProfile({
          id: nextSelectedStudent.id,
          name: nextSelectedStudent.name,
          keyStage: nextSelectedStudent.keyStage || "",
          year: nextSelectedStudent.year || "",
          age: nextSelectedStudent.age
        });
        await this.loadStatsForSelectedStudent();
      } else {
        this.selectedStudent = null;
        this.selectedStudentId = "";
        this.studentContext.clearProfile();
        this.selectedStats = this.studentContext.emptyStats();
      }
    } catch (error) {
      this.students = [];
      this.selectedStudent = null;
      this.selectedStudentId = "";
      this.selectedStats = this.studentContext.emptyStats();
      this.errorMessage = this.auth.readError(error);
    }
  }

  private async loadStatsForSelectedStudent(): Promise<void> {
    if (!this.selectedStudent) {
      this.selectedStats = this.studentContext.emptyStats();
      return;
    }

    try {
      const stats = await this.auth.withAccessToken((token) =>
        firstValueFrom(this.api.getDiaryStats(token, this.selectedStudent!.id))
      );
      this.selectedStats = stats.data;
    } catch (error) {
      this.selectedStats = this.studentContext.emptyStats(this.selectedStudent.id);
      this.errorMessage = this.auth.readError(error);
    }
  }
}
