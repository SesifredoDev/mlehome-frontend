import { CommonModule } from "@angular/common";
import { Component } from "@angular/core";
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

// Define an interface locally matching the backend's EvidenceAsset properties
interface EvidenceAsset {
  _id: string;
  studentId: string;
  fileName: string;
  mimeType: string;
  description?: string;
  sizeBytes?: number;
}

@Component({
  selector: "app-diary-page",
  standalone: true,
  imports: [ActivityCardComponent, CommonModule, FormsModule, IonicModule, RouterModule],
  templateUrl: "./diary.page.html",
  styleUrl: "./diary.page.css"
})
export class DiaryPage {
  readonly subjects = subjectOptions;
  entries: DiaryEntry[] = [];
  evidenceAssets: EvidenceAsset[] = [];
  selectedSubject: Subject | "all" = "all";
  searchTerm = "";
  errorMessage = "";
  needsChildLink = false;
  isLoadingEvidence = false;
  private activeEntryId: string | null = null;

  constructor(
      private readonly api: ApiService,
      private readonly auth: AuthService,
      private readonly route: ActivatedRoute,
      private readonly studentContext: StudentContextService,
      private readonly router: Router
  ) {}

  ionViewWillEnter(): void {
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

  selectedEvidenceAssets(): EvidenceAsset[] {
    const entry = this.selectedEntry();
    if (!entry?.evidence?.length) {
      return [];
    }

    const linkedIds = new Set(entry.evidence.map((ev) => ev.evidenceId));
    return this.evidenceAssets.filter((asset) => linkedIds.has(asset._id));
  }

  selectedEvidenceCount(): number {
    return this.selectedEvidenceAssets().length;
  }

  openEntry(entryId: string): void {
    this.activeEntryId = entryId;
    void this.router.navigate(["/app/diary", entryId]);
    void this.loadEvidenceForSelection();
  }

  getAssetUrl(evidenceId: string): string {
    return `${this.api.getApiBaseUrl()}/evidence/${evidenceId}/content`;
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

      // Seed evidence lookup array simultaneously
      await this.loadEvidenceForSelection();
    } catch (error) {
      this.entries = [];
      this.errorMessage = this.auth.readError(error);
    }
  }

  private async loadEvidenceForSelection(): Promise<void> {
    const studentId = this.studentContext.currentStudentId();
    if (!studentId || !this.activeEntryId) {
      this.evidenceAssets = [];
      return;
    }

    this.isLoadingEvidence = true;
    try {
      // Requests evidence array matching endpoint defined in backend routes
      const response = await this.auth.withAccessToken((token) =>
          firstValueFrom(this.api.http.get<{ data: EvidenceAsset[] }>(
              `${this.api.getApiBaseUrl()}/evidence/students/${studentId}`,
              { headers: { Authorization: `Bearer ${token}` } }
          ))
      );
      this.evidenceAssets = response.data;
    } catch (error) {
      console.error("Could not fetch journal evidence metadata", error);
    } finally {
      this.isLoadingEvidence = false;
    }
  }
}
