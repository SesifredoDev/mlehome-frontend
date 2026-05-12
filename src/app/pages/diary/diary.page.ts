import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import { RouterModule } from "@angular/router";
import { IonicModule, RefresherCustomEvent } from "@ionic/angular";
import { firstValueFrom } from "rxjs";

import { ActivityCardComponent } from "../../components/activity-card.component";
import { subjectOptions } from "../../data/mock-data";
import { DiaryEntry, Subject } from "../../models";
import { ApiService } from "../../services/api.service";
import { AuthService } from "../../services/auth.service";
import { StudentContextService } from "../../services/student-context.service";

@Component({
  selector: "app-diary-page",
  standalone: true,
  imports: [ActivityCardComponent, CommonModule, FormsModule, IonicModule, RouterModule],
  templateUrl: "./diary.page.html",
  styleUrl: "./diary.page.css"
})
export class DiaryPage implements OnInit {
  readonly subjects = subjectOptions;
  entries: DiaryEntry[] = [];
  selectedSubject: Subject | "all" = "all";
  searchTerm = "";
  errorMessage = "";
  needsChildLink = false;
  private activeEntryId: string | null = null;

  constructor(
    private readonly api: ApiService,
    private readonly auth: AuthService,
    private readonly route: ActivatedRoute,
    private readonly studentContext: StudentContextService,
    private readonly router: Router
  ) {}

  ngOnInit(): void {
    this.activeEntryId = this.route.snapshot.paramMap.get("entryId");
    void this.load();
  }

  async refresh(event: RefresherCustomEvent): Promise<void> {
    await this.load();
    event.target.complete();
  }

  filteredEntries(): DiaryEntry[] {
    const term = this.searchTerm.trim().toLowerCase();

    return this.entries.filter((entry) => {
      const matchesSubject = this.selectedSubject === "all" || entry.subject === this.selectedSubject;
      const matchesSearch =
        !term ||
        entry.title.toLowerCase().includes(term) ||
        entry.description?.toLowerCase().includes(term) ||
        entry.location?.toLowerCase().includes(term);

      return matchesSubject && matchesSearch;
    });
  }

  selectedEntry(): DiaryEntry | undefined {
    return this.activeEntryId ? this.entries.find((entry) => entry._id === this.activeEntryId) : undefined;
  }

  openEntry(entryId: string): void {
    this.activeEntryId = entryId;
    void this.router.navigate(["/app/diary", entryId]);
  }

  private async load(): Promise<void> {
    this.errorMessage = "";
    this.needsChildLink = false;
    const studentId = this.studentContext.currentStudentId();

    if (!studentId) {
      this.entries = [];
      this.needsChildLink = true;
      return;
    }

    try {
      const response = await this.auth.withAccessToken((token) =>
        firstValueFrom(this.api.listDiaryEntries(token, studentId))
      );
      this.entries = response.data;
    } catch (error) {
      this.entries = [];
      this.errorMessage = this.auth.readError(error);
    }
  }
}
