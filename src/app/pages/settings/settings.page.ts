import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import { IonicModule } from "@ionic/angular";
import { firstValueFrom } from "rxjs";

import { ChildLink, GuardianTutorAccess } from "../../models";
import { ApiService } from "../../services/api.service";
import { AuthService } from "../../services/auth.service";
import { StudentContextService } from "../../services/student-context.service";

@Component({
  selector: "app-settings-page",
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule],
  templateUrl: "./settings.page.html",
  styleUrl: "./settings.page.css"
})
export class SettingsPage implements OnInit {
  apiBaseUrl = this.api.getApiBaseUrl();
  apiSaved = false;
  apiStatus = "";
  apiError = "";
  studentId = "";
  studentName = "";
  keyStage = "";
  year = "";
  learnerSaved = false;
  studentLinkCode = "";
  selectedTutorChildLinkId = "";
  linkError = "";
  creatingLink = false;
  tutorAccess: GuardianTutorAccess[] = [];
  tutorAccessSelections: Record<string, string[]> = {};
  tutorAccessMessage = "";
  tutorAccessError = "";
  savingTutorId = "";
  childCanLog = true;
  childLinkCode = "";
  childActivationCode = "";
  childLinkMessage = "";
  childLinkError = "";
  creatingChildLink = false;
  activatingChildLink = false;
  childLinks: ChildLink[] = [];

  constructor(
    private readonly api: ApiService,
    readonly auth: AuthService,
    private readonly studentContext: StudentContextService,
    private readonly route: ActivatedRoute,
    private readonly router: Router
  ) {
    const profile = this.studentContext.currentProfile();
    const account = this.auth.account();

    if (profile) {
      this.studentId = profile.id;
      this.studentName = profile.name;
      this.keyStage = profile.keyStage;
      this.year = profile.year;
    } else if (account?.role === "child") {
      this.studentId = `child-${account._id}`;
      this.studentName = account.displayName || "";
    }
  }

  ngOnInit(): void {
    const childLink = this.route.snapshot.queryParamMap.get("childLink");

    if (childLink) {
      this.childActivationCode = childLink;
    }

    void this.loadSettingsData();
  }

  saveApiUrl(): void {
    this.api.setApiBaseUrl(this.apiBaseUrl);
    this.apiSaved = true;
    this.apiStatus = "";
    this.apiError = "";
  }

  async checkApiHealth(): Promise<void> {
    this.apiStatus = "";
    this.apiError = "";

    try {
      const response = await firstValueFrom(this.api.health());
      this.apiStatus = `Backend ready: ${response.status}`;
    } catch (error) {
      this.apiError = this.auth.readError(error);
    }
  }

  saveLearner(): void {
    if (!this.studentId.trim()) {
      this.learnerSaved = false;
      return;
    }

    this.studentContext.saveProfile({
      id: this.studentId,
      name: this.studentName,
      keyStage: this.keyStage,
      year: this.year
    });
    this.learnerSaved = true;
  }

  async createLinkCode(): Promise<void> {
    this.studentLinkCode = "";
    this.linkError = "";
    this.creatingLink = true;
    const childLink = this.selectedTutorChildLink();

    if (!childLink) {
      this.linkError = "Select an active child before creating a tutor link.";
      this.creatingLink = false;
      return;
    }

    try {
      const response = await this.auth.withAccessToken((token) =>
        firstValueFrom(this.api.createStudentLink(token, { childLinkId: childLink._id }))
      );
      this.studentLinkCode = response.data.code;
    } catch (error) {
      this.linkError = this.auth.readError(error);
    } finally {
      this.creatingLink = false;
    }
  }

  async createChildLinkCode(): Promise<void> {
    this.childLinkCode = "";
    this.childLinkError = "";
    this.creatingChildLink = true;

    try {
      const response = await this.auth.withAccessToken((token) =>
        firstValueFrom(
          this.api.createChildLink(token, {
            canLogEntries: this.childCanLog
          })
        )
      );
      this.childLinkCode = response.data.code;
      await this.loadChildLinks();
    } catch (error) {
      this.childLinkError = this.auth.readError(error);
    } finally {
      this.creatingChildLink = false;
    }
  }

  async activateChildLinkCode(): Promise<void> {
    this.childLinkMessage = "";
    this.childLinkError = "";
    const childLinkToken = this.extractChildLinkToken(this.childActivationCode);

    if (!childLinkToken) {
      this.childLinkError = "Enter a child link first.";
      return;
    }

    const account = this.auth.account();
    const studentName = this.studentName.trim() || account?.displayName?.trim() || "";

    if (!studentName) {
      this.childLinkError = "Enter the child display name first.";
      return;
    }

    this.activatingChildLink = true;

    try {
      const response = await this.auth.withAccessToken((token) =>
        firstValueFrom(
          this.api.activateChildLink(token, {
            code: childLinkToken,
            studentId: this.studentId.trim() || (account ? `child-${account._id}` : undefined),
            studentName,
            keyStage: this.keyStage.trim() || undefined,
            year: this.year.trim() || undefined
          })
        )
      );
      this.studentContext.selectChildLink(response.data);
      this.childActivationCode = "";
      this.childLinkMessage = `Connected to ${response.data.studentName || response.data.studentId}.`;
      await this.loadChildLinks();
    } catch (error) {
      this.childLinkError = this.auth.readError(error);
    } finally {
      this.activatingChildLink = false;
    }
  }

  async revokeChildLink(link: ChildLink): Promise<void> {
    this.childLinkError = "";

    try {
      await this.auth.withAccessToken((token) =>
        firstValueFrom(this.api.revokeChildLink(token, link._id))
      );

      if (link.studentId && this.studentContext.currentStudentId() === link.studentId) {
        this.studentContext.clearProfile();
      }

      await this.loadChildLinks();
      await this.loadTutorAccess();
    } catch (error) {
      this.childLinkError = this.auth.readError(error);
    }
  }

  childLinkStatus(link: ChildLink): string {
    if (link.status === "pending") {
      return `Pending link ${link.code}`;
    }

    if (link.status === "active") {
      return link.canLogEntries ? "Connected - child logging enabled" : "Connected - view only";
    }

    return "Revoked";
  }

  childInviteLink(): string {
    if (!this.childLinkCode) {
      return "";
    }

    const params = new URLSearchParams({
      role: "child",
      childLink: this.childLinkCode
    });

    return `${window.location.origin}/signup?${params.toString()}`;
  }

  activeChildLinks(): ChildLink[] {
    return this.childLinks.filter((link) => link.status === "active" && Boolean(link.studentId));
  }

  selectedTutorChildLink(): ChildLink | undefined {
    const activeChildren = this.activeChildLinks();

    return (
      activeChildren.find((link) => link._id === this.selectedTutorChildLinkId) ??
      activeChildren[0]
    );
  }

  tutorDisplayName(tutor: GuardianTutorAccess): string {
    return tutor.tutorName || tutor.tutorEmail || tutor.tutorAccountId;
  }

  tutorChildSummary(tutor: GuardianTutorAccess): string {
    const selectedCount = this.tutorAccessSelections[tutor.tutorAccountId]?.length ?? 0;

    if (selectedCount === 0) {
      return "No children selected";
    }

    return `${selectedCount} child${selectedCount === 1 ? "" : "ren"} selected`;
  }

  tutorCanSeeChild(tutor: GuardianTutorAccess, child: ChildLink): boolean {
    return Boolean(this.tutorAccessSelections[tutor.tutorAccountId]?.includes(child._id));
  }

  setTutorChildSelection(
    tutor: GuardianTutorAccess,
    child: ChildLink,
    checked: boolean
  ): void {
    const selected = new Set(this.tutorAccessSelections[tutor.tutorAccountId] ?? []);

    if (checked) {
      selected.add(child._id);
    } else {
      selected.delete(child._id);
    }

    this.tutorAccessSelections = {
      ...this.tutorAccessSelections,
      [tutor.tutorAccountId]: Array.from(selected)
    };
  }

  async saveTutorAccess(tutor: GuardianTutorAccess): Promise<void> {
    this.tutorAccessError = "";
    this.tutorAccessMessage = "";
    this.savingTutorId = tutor.tutorAccountId;

    try {
      const response = await this.auth.withAccessToken((token) =>
        firstValueFrom(
          this.api.updateGuardianTutorChildren(token, tutor.tutorAccountId, {
            childLinkIds: this.tutorAccessSelections[tutor.tutorAccountId] ?? []
          })
        )
      );
      this.setTutorAccess(response.data);
      this.tutorAccessMessage = `Updated ${this.tutorDisplayName(tutor)}.`;
    } catch (error) {
      this.tutorAccessError = this.auth.readError(error);
    } finally {
      this.savingTutorId = "";
    }
  }

  private async loadSettingsData(): Promise<void> {
    await this.loadChildLinks();
    await this.loadTutorAccess();
  }

  private async loadChildLinks(): Promise<void> {
    const role = this.auth.account()?.role;

    if (role !== "parent" && role !== "child") {
      return;
    }

    try {
      const response = await this.auth.withAccessToken((token) =>
        firstValueFrom(this.api.listChildLinks(token))
      );
      this.childLinks = response.data;
      const activeChildren = this.activeChildLinks();

      if (
        this.auth.account()?.role === "parent" &&
        activeChildren.length > 0 &&
        !activeChildren.some((link) => link._id === this.selectedTutorChildLinkId)
      ) {
        this.selectedTutorChildLinkId = activeChildren[0]._id;
      }

      const activeLink = this.childLinks.find((link) => link.status === "active" && link.studentId);

      if (activeLink) {
        this.studentContext.selectChildLink(activeLink);
        this.studentId = activeLink.studentId || "";
        this.studentName = activeLink.studentName || activeLink.studentId || "";
        this.keyStage = activeLink.keyStage || "";
        this.year = activeLink.year || "";
      }
    } catch (error) {
      this.childLinkError = this.auth.readError(error);
    }
  }

  private async loadTutorAccess(): Promise<void> {
    if (this.auth.account()?.role !== "parent") {
      return;
    }

    try {
      const response = await this.auth.withAccessToken((token) =>
        firstValueFrom(this.api.listGuardianTutors(token))
      );
      this.setTutorAccess(response.data);
    } catch (error) {
      this.tutorAccessError = this.auth.readError(error);
    }
  }

  private setTutorAccess(tutors: GuardianTutorAccess[]): void {
    this.tutorAccess = tutors;
    this.tutorAccessSelections = Object.fromEntries(
      tutors.map((tutor) => [
        tutor.tutorAccountId,
        tutor.children.map((child) => child.childLinkId)
      ])
    );
  }

  private extractChildLinkToken(value: string): string {
    const trimmed = value.trim();

    if (!trimmed) {
      return "";
    }

    try {
      const parsed = new URL(trimmed, window.location.origin);
      return parsed.searchParams.get("childLink")?.trim() || trimmed;
    } catch {
      return trimmed;
    }
  }

  async logout(): Promise<void> {
    await this.auth.logout();
    await this.router.navigateByUrl("/login", { replaceUrl: true });
  }
}
