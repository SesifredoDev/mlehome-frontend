import { CommonModule } from "@angular/common";
import { Component } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { Router, RouterModule } from "@angular/router";
import { IonicModule, NavController, RefresherCustomEvent } from "@ionic/angular";
import { firstValueFrom } from "rxjs";

import { ActivityCardComponent } from "../../components/activity-card.component";
import { MetricCardComponent } from "../../components/metric-card.component";
import { roundHours } from "../../data/mock-data";
import { ChildLink, ChildProfile, DiaryEntry, DiaryStats } from "../../models";
import { ApiService } from "../../services/api.service";
import { AuthService } from "../../services/auth.service";
import { StudentContextService } from "../../services/student-context.service";

@Component({
  selector: "app-parent-home-page",
  standalone: true,
  imports: [ActivityCardComponent, CommonModule, FormsModule, IonicModule, MetricCardComponent, RouterModule],
  templateUrl: "./parent-home.page.html",
  styleUrl: "./parent-home.page.css"
})
export class ParentHomePage {
  children: ChildProfile[] = [];
  primaryChild: ChildProfile | null = null;
  selectedChildId = "";
  entries: DiaryEntry[] = [];
  stats: DiaryStats;
  isLoading = true;
  errorMessage = "";
  childLinks: ChildLink[] = [];

  constructor(
    private readonly api: ApiService,
    private readonly auth: AuthService,
    private readonly studentContext: StudentContextService,
    private readonly navController: NavController,
    private readonly router: Router
  ) {
    this.primaryChild = this.studentContext.currentProfile();
    this.children = this.primaryChild ? [this.primaryChild] : [];
    this.selectedChildId = this.primaryChild?.id ?? "";
    this.stats = this.studentContext.emptyStats(this.primaryChild?.id ?? "");
  }

  get recentEntries(): DiaryEntry[] {
    return this.entries.slice(0, 3);
  }

  ionViewWillEnter(): void {
    void this.load();
  }

  async refresh(event: RefresherCustomEvent): Promise<void> {
    await this.load();
    event.target.complete();
  }

  greeting(): string {
    const name = this.auth.account()?.displayName || "home educator";
    return `Welcome, ${name}`;
  }

  isChildAccount(): boolean {
    return this.auth.account()?.role === "child";
  }

  tutorHours(): number {
    return roundHours(this.stats.externalTutorMinutes);
  }

  activityEvidenceStatus(): string {
    if (!this.primaryChild) {
      return "Not linked";
    }

    return this.primaryChild.canLog ? "Allowed" : "View only";
  }

  activityEvidenceMessage(): string {
    if (!this.primaryChild) {
      return "Ask your parent to create a child record with login enabled before viewing or logging diary activity.";
    }

    if (this.primaryChild.canLog) {
      return "Your parent allows this child account to log activity evidence.";
    }

    return "This child account is view-only. You can view diary activity but cannot log activity evidence.";
  }

  childCaption(child: ChildProfile): string {
    if (child.id === this.primaryChild?.id) {
      return "Selected learner";
    }

    return child.canLog ? "Child logging enabled" : "View only";
  }

  selectedChildDetail(): string {
    if (!this.primaryChild) {
      return "Select a linked child to view diary activity.";
    }

    return [
      this.primaryChild.age !== undefined ? `Age ${this.primaryChild.age}` : "",
      this.primaryChild.keyStage,
      this.primaryChild.year
    ].filter(Boolean).join(" - ") || "No year set";
  }

  selectChild(child: ChildProfile): void {
    this.selectedChildId = child.id;

    if (child.id === this.primaryChild?.id) {
      return;
    }

    this.studentContext.saveProfile(child);
    void this.load();
  }

  selectChildById(childId: string): void {
    const child = this.children.find((candidate) => candidate.id === childId);

    if (child) {
      this.selectChild(child);
    }
  }

  openEntry(entryId: string): void {
    void this.router.navigate(["/app/diary", entryId]);
  }

  logout(event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();
    void this.auth.logout();
    void this.navController.navigateRoot("/login", { replaceUrl: true });
  }

  private async load(): Promise<void> {
    this.isLoading = true;
    this.errorMessage = "";
    this.primaryChild = this.studentContext.currentProfile();
    this.children = this.primaryChild ? [this.primaryChild] : [];
    this.selectedChildId = this.primaryChild?.id ?? "";

    try {
      await this.loadChildConnections();

      if (!this.primaryChild) {
        this.entries = [];
        this.stats = this.studentContext.emptyStats("");
        return;
      }

      const selectedChild = this.primaryChild;

      const [entriesResponse, statsResponse] = await this.auth.withAccessToken((token) =>
        Promise.all([
          firstValueFrom(this.api.listDiaryEntries(token, selectedChild.id)),
          firstValueFrom(this.api.getDiaryStats(token, selectedChild.id))
        ])
      );

      this.entries = entriesResponse.data;
      this.stats = statsResponse.data;
    } catch (error) {
      this.entries = [];
      this.stats = this.studentContext.emptyStats(this.primaryChild?.id ?? "");
      this.errorMessage = this.auth.readError(error);
    } finally {
      this.isLoading = false;
    }
  }

  private async loadChildConnections(): Promise<void> {
    const role = this.auth.account()?.role;

    if (role !== "parent" && role !== "child") {
      return;
    }

    const response = await this.auth.withAccessToken((token) =>
      firstValueFrom(this.api.listChildLinks(token))
    );
    this.childLinks = response.data;

    if (role === "child") {
      const activeLink = this.childLinks.find((link) => link.status === "active" && link.studentId);

      if (activeLink) {
        this.studentContext.selectChildLink(activeLink);
        this.primaryChild = this.studentContext.profileFromChildLink(activeLink);
        this.children = [this.primaryChild];
        this.selectedChildId = this.primaryChild.id;
      } else {
        this.studentContext.clearProfile();
        this.primaryChild = null;
        this.children = [];
        this.selectedChildId = "";
      }

      return;
    }

    const current = this.studentContext.currentProfile();
    const linkedChildren = this.childLinks
      .filter((link) => link.status === "active" && link.studentId)
      .map((link) => this.studentContext.profileFromChildLink(link));
    const deduped = new Map<string, ChildProfile>();

    for (const child of [...(current ? [current] : []), ...linkedChildren]) {
      deduped.set(child.id, child);
    }

    const preferredChild =
      current ? deduped.get(current.id) : linkedChildren.find((child) => child.canLog) ?? linkedChildren[0];

    this.primaryChild = preferredChild ?? null;
    this.children = Array.from(deduped.values());
    this.selectedChildId = this.primaryChild?.id ?? "";

    if (this.primaryChild?.canLog) {
      this.studentContext.saveProfile(this.primaryChild);
    } else if (!this.primaryChild) {
      this.studentContext.clearProfile();
    }
  }
}
