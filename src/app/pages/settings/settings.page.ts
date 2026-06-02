import { CommonModule } from "@angular/common";
import { ChangeDetectorRef, Component } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { Router } from "@angular/router";
import { IonicModule } from "@ionic/angular";
import { firstValueFrom } from "rxjs";

import { ChildGuardianAccess, ChildLink, GuardianTutorAccess } from "../../models";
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
export class SettingsPage {
  studentId = "";
  studentName = "";
  dateOfBirth = "";
  keyStage = "";
  selectedChildProfileLinkId = "";
  childProfileMessage = "";
  childProfileError = "";
  savingChildProfile = false;
  studentLinkCode = "";
  studentLinkMessage = "";
  guardianLinkCode = "";
  guardianLinkMessage = "";
  guardianLinkError = "";
  creatingGuardianLink = false;
  guardianActivationCode = "";
  guardianActivationMessage = "";
  guardianActivationError = "";
  activatingGuardianLink = false;
  childGuardianAccess: ChildGuardianAccess[] = [];
  loadingGuardianAccess = false;
  removingGuardianAccessId = "";
  selectedTutorChildLinkId = "";
  linkError = "";
  creatingLink = false;
  tutorAccess: GuardianTutorAccess[] = [];
  tutorAccessSelections: Record<string, string[]> = {};
  tutorAccessMessage = "";
  tutorAccessError = "";
  savingTutorId = "";
  childCanLog = true;
  childLinkError = "";
  creatingChildLink = false;
  childLoginEnabled = false;
  childLoginEmail = "";
  childLoginPassword = "";
  childLinks: ChildLink[] = [];

  constructor(
    private readonly api: ApiService,
    readonly auth: AuthService,
    private readonly studentContext: StudentContextService,
    private readonly router: Router,
    private readonly cdr: ChangeDetectorRef
  ) {
    const profile = this.studentContext.currentProfile();

    if (profile) {
      this.studentId = profile.id;
      this.studentName = profile.name;
      this.dateOfBirth = profile.dateOfBirth || "";
      this.keyStage = profile.keyStage;
    }
  }

  ionViewWillEnter(): void {
    void this.loadSettingsData().finally(() => this.refreshView());
  }

  accountDisplayName(): string {
    return this.auth.account()?.displayName || this.auth.account()?.email || "Settings";
  }

  accountInitials(): string {
    const source = this.auth.account()?.displayName || this.auth.account()?.email || "Account";
    const initials = source
      .split(/[\s@.]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("");

    return initials || "A";
  }

  roleLabel(): string {
    switch (this.auth.account()?.role) {
      case "parent":
        return "Parent";
      case "child":
        return "Child";
      case "tutor":
        return "Tutor";
      case "integration":
        return "Integration";
      default:
        return "No role";
    }
  }

  settingsSubtitle(): string {
    switch (this.auth.account()?.role) {
      case "parent":
        return "Manage child profiles, child login access, and tutor sharing.";
      case "child":
        return "View the profile and permissions managed by your parent.";
      case "tutor":
        return "Your account settings and privacy defaults.";
      default:
        return "Manage your account preferences.";
    }
  }

  async createLinkCode(): Promise<void> {
    this.studentLinkCode = "";
    this.studentLinkMessage = "";
    this.linkError = "";
    this.creatingLink = true;
    const childLink = this.selectedTutorChildLink();

    if (!childLink) {
      this.linkError = "Select an active child before creating a tutor link.";
      this.creatingLink = false;
      this.refreshView();
      return;
    }

    try {
      const response = await this.auth.withAccessToken((token) =>
        firstValueFrom(this.api.createStudentLink(token, { childLinkId: childLink._id }))
      );
      this.studentLinkCode = response.data.code;
      this.studentLinkMessage = "Share this code with the tutor.";
    } catch (error) {
      this.linkError = this.auth.readError(error);
    } finally {
      this.creatingLink = false;
      this.refreshView();
    }
  }

  async copyStudentLinkCode(): Promise<void> {
    await this.copyCode(this.studentLinkCode, "tutor");
  }

  async createGuardianLinkCode(): Promise<void> {
    this.guardianLinkCode = "";
    this.guardianLinkMessage = "";
    this.guardianLinkError = "";
    this.creatingGuardianLink = true;
    this.refreshView();
    const childLink = this.selectedChildProfileLink();

    if (!childLink) {
      this.guardianLinkError = "Select a child before creating an add guardian code.";
      this.creatingGuardianLink = false;
      this.refreshView();
      return;
    }

    if (!this.canCreateGuardianLink(childLink)) {
      this.guardianLinkError = "Only the head parent can add guardians for this child.";
      this.creatingGuardianLink = false;
      this.refreshView();
      return;
    }

    try {
      const response = await this.auth.withAccessToken((token) =>
        firstValueFrom(this.api.createGuardianLink(token, { childLinkId: childLink._id }))
      );
      this.guardianLinkCode = response.data.code;
      this.guardianLinkMessage = "Share this code with the other parent. They can enter it in Settings.";
    } catch (error) {
      this.guardianLinkError = this.auth.readError(error);
    } finally {
      this.creatingGuardianLink = false;
      this.refreshView();
    }
  }

  async copyGuardianLinkCode(): Promise<void> {
    await this.copyCode(this.guardianLinkCode, "guardian");
  }

  async activateGuardianLinkCode(): Promise<void> {
    this.guardianActivationMessage = "";
    this.guardianActivationError = "";
    const code = this.guardianActivationCode.trim();

    if (!code) {
      this.guardianActivationError = "Enter an add guardian code first.";
      this.refreshView();
      return;
    }

    this.activatingGuardianLink = true;
    this.refreshView();

    try {
      const response = await this.auth.withAccessToken((token) =>
        firstValueFrom(this.api.activateGuardianLink(token, code))
      );
      this.guardianActivationCode = "";
      this.guardianActivationMessage = `Added guardian access to ${response.data.studentName || "child"}.`;
      await this.loadChildLinks();
      await this.loadTutorAccess();
      await this.loadSelectedChildGuardianAccess();
    } catch (error) {
      this.guardianActivationError = this.auth.readError(error);
    } finally {
      this.activatingGuardianLink = false;
      this.refreshView();
    }
  }

  async createChildRecord(): Promise<void> {
    this.childLinkError = "";
    this.childProfileError = "";

    if (!this.studentName.trim()) {
      this.childProfileError = "Enter the child name before creating a record.";
      this.refreshView();
      return;
    }

    if (this.dateOfBirth.trim() && this.calculateAge(this.dateOfBirth) === undefined) {
      this.childProfileError = "Enter a valid date of birth.";
      this.refreshView();
      return;
    }

    if (!this.validateChildLoginFields()) {
      this.refreshView();
      return;
    }

    this.creatingChildLink = true;
    this.refreshView();

    try {
      const response = await this.auth.withAccessToken((token) =>
        firstValueFrom(
          this.api.createChildLink(token, {
            studentName: this.studentName.trim(),
            dateOfBirth: this.dateOfBirth.trim() || undefined,
            keyStage: this.keyStage.trim() || undefined,
            canLogEntries: this.childCanLog,
            loginCredentials: this.childLoginEnabled ? this.childLoginCredentialsPayload() : undefined
          })
        )
      );
      this.selectedChildProfileLinkId = response.data._id;
      this.childLoginPassword = "";
      this.childProfileMessage = `Created child record for ${response.data.studentName || "child"}.`;
      await this.loadChildLinks();
      await this.loadSelectedChildGuardianAccess();
    } catch (error) {
      this.childLinkError = this.auth.readError(error);
    } finally {
      this.creatingChildLink = false;
      this.refreshView();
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
      await this.loadSelectedChildGuardianAccess();
    } catch (error) {
      this.childLinkError = this.auth.readError(error);
    } finally {
      this.refreshView();
    }
  }

  childLinkStatus(link: ChildLink): string {
    if (link.status === "pending") {
      return "Pending legacy link";
    }

    if (link.status === "active") {
      const loginStatus = link.childLoginEnabled ? "child login enabled" : "no child login";
      const loggingStatus = link.canLogEntries ? "diary logging enabled" : "view only";

      return `${loginStatus} - ${loggingStatus}`;
    }

    return "Revoked";
  }

  childGuardianRole(link: ChildLink): string {
    return this.canCreateGuardianLink(link) ? "Head parent" : "Guardian";
  }

  childGuardianCount(link: ChildLink): number {
    return link.guardianAccountIds?.length ?? 1;
  }

  guardianAccessDisplayName(guardian: ChildGuardianAccess): string {
    if (guardian.accountId === this.auth.account()?._id) {
      return guardian.displayName || guardian.email || "You";
    }

    return guardian.displayName || guardian.email || guardian.accountId;
  }

  canCreateGuardianLink(link = this.selectedChildProfileLink()): boolean {
    return Boolean(
      link &&
        link.status === "active" &&
        (link.isHeadGuardian ?? link.guardianAccountId === this.auth.account()?._id)
    );
  }

  editableChildLinks(): ChildLink[] {
    return this.childLinks.filter((link) => link.status !== "revoked");
  }

  selectedChildProfileLink(): ChildLink | undefined {
    return this.editableChildLinks().find((link) => link._id === this.selectedChildProfileLinkId);
  }

  startNewChildProfile(): void {
    this.selectedChildProfileLinkId = "";
    this.studentName = "";
    this.dateOfBirth = "";
    this.keyStage = "";
    this.childCanLog = true;
    this.childLoginEnabled = false;
    this.childLoginEmail = "";
    this.childLoginPassword = "";
    this.childProfileMessage = "";
    this.childProfileError = "";
    this.guardianLinkCode = "";
    this.guardianLinkMessage = "";
    this.guardianLinkError = "";
    this.childGuardianAccess = [];
    this.loadingGuardianAccess = false;
    this.removingGuardianAccessId = "";
  }

  selectChildProfileLink(linkId: string, loadGuardianAccess = true): void {
    const link = this.childLinks.find((candidate) => candidate._id === linkId);

    if (!link) {
      this.startNewChildProfile();
      return;
    }

    this.selectedChildProfileLinkId = link._id;
    this.studentId = link.studentId || "";
    this.studentName = link.studentName || "";
    this.dateOfBirth = link.dateOfBirth || "";
    this.keyStage = link.keyStage || "";
    this.childCanLog = link.canLogEntries;
    this.childLoginEnabled = link.childLoginEnabled ?? Boolean(link.childAccountId);
    this.childLoginEmail = "";
    this.childLoginPassword = "";
    this.childProfileMessage = "";
    this.childProfileError = "";
    this.guardianLinkCode = "";
    this.guardianLinkMessage = "";
    this.guardianLinkError = "";

    if (loadGuardianAccess) {
      void this.loadSelectedChildGuardianAccess();
    }
  }

  async removeChildGuardianAccess(guardian: ChildGuardianAccess): Promise<void> {
    const childLink = this.selectedChildProfileLink();

    if (!childLink) {
      this.guardianLinkError = "Select a child before removing guardian access.";
      this.refreshView();
      return;
    }

    if (guardian.isHeadGuardian) {
      this.guardianLinkError = "The head parent cannot be removed from this child.";
      this.refreshView();
      return;
    }

    this.guardianLinkError = "";
    this.guardianLinkMessage = "";
    this.removingGuardianAccessId = guardian.accountId;
    this.refreshView();

    try {
      const response = await this.auth.withAccessToken((token) =>
        firstValueFrom(
          this.api.removeChildGuardianAccess(token, childLink._id, guardian.accountId)
        )
      );
      this.childGuardianAccess = response.data;
      this.guardianLinkMessage = `Removed guardian access for ${this.guardianAccessDisplayName(guardian)}.`;
      await this.loadChildLinks();
    } catch (error) {
      this.guardianLinkError = this.auth.readError(error);
    } finally {
      this.removingGuardianAccessId = "";
      this.refreshView();
    }
  }

  async saveChildProfile(): Promise<void> {
    const link = this.selectedChildProfileLink();
    this.childProfileMessage = "";
    this.childProfileError = "";

    if (!link) {
      this.childProfileError = "Select a child profile to update.";
      this.refreshView();
      return;
    }

    if (!this.studentName.trim()) {
      this.childProfileError = "Child name is required.";
      this.refreshView();
      return;
    }

    if (this.dateOfBirth.trim() && this.calculateAge(this.dateOfBirth) === undefined) {
      this.childProfileError = "Enter a valid date of birth.";
      this.refreshView();
      return;
    }

    if (!this.validateChildLoginFields(link)) {
      this.refreshView();
      return;
    }

    this.savingChildProfile = true;
    this.refreshView();

    try {
      const response = await this.auth.withAccessToken((token) =>
        firstValueFrom(
          this.api.updateChildLink(token, link._id, {
            studentName: this.studentName.trim(),
            dateOfBirth: this.dateOfBirth.trim() || undefined,
            keyStage: this.keyStage.trim() || undefined,
            canLogEntries: this.childCanLog,
            loginEnabled: this.childLoginEnabled,
            loginCredentials: this.childLoginEnabled && !link.childAccountId
              ? this.childLoginCredentialsPayload()
              : undefined
          })
        )
      );
      this.childProfileMessage = `Saved ${response.data.studentName}.`;
      this.childLoginPassword = "";

      if (response.data.studentId && this.studentContext.currentStudentId() === response.data.studentId) {
        this.studentContext.selectChildLink(response.data);
      }

      await this.loadChildLinks();
      await this.loadSelectedChildGuardianAccess();
    } catch (error) {
      this.childProfileError = this.auth.readError(error);
    } finally {
      this.savingChildProfile = false;
      this.refreshView();
    }
  }

  selectedChildHasLoginCredentials(): boolean {
    return Boolean(this.selectedChildProfileLink()?.childAccountId);
  }

  showChildLoginCredentialFields(): boolean {
    const selectedChild = this.selectedChildProfileLink();

    return this.childLoginEnabled && !selectedChild?.childAccountId;
  }

  private validateChildLoginFields(link?: ChildLink): boolean {
    if (!this.childLoginEnabled || link?.childAccountId) {
      return true;
    }

    if (!this.childLoginEmail.trim()) {
      this.childProfileError = "Enter an email address for the child login.";
      return false;
    }

    if (this.childLoginPassword.length < 10) {
      this.childProfileError = "Enter a child login password with at least 10 characters.";
      return false;
    }

    return true;
  }

  private childLoginCredentialsPayload(): { email: string; password: string } | undefined {
    if (!this.childLoginEnabled) {
      return undefined;
    }

    return {
      email: this.childLoginEmail.trim(),
      password: this.childLoginPassword
    };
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
    this.refreshView();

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
      this.refreshView();
    }
  }

  private async loadSettingsData(): Promise<void> {
    await this.loadChildLinks();
    await this.loadTutorAccess();
    await this.loadSelectedChildGuardianAccess();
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
      const editableChildren = this.editableChildLinks();

      if (
        this.auth.account()?.role === "parent" &&
        activeChildren.length > 0 &&
        !activeChildren.some((link) => link._id === this.selectedTutorChildLinkId)
      ) {
        this.selectedTutorChildLinkId = activeChildren[0]._id;
      }

      if (
        this.auth.account()?.role === "parent" &&
        editableChildren.length > 0 &&
        !editableChildren.some((link) => link._id === this.selectedChildProfileLinkId)
      ) {
        this.selectChildProfileLink(editableChildren[0]._id, false);
      }

      const activeLink = this.childLinks.find((link) => link.status === "active" && link.studentId);

      if (activeLink) {
        this.studentContext.selectChildLink(activeLink);

        if (this.auth.account()?.role === "child") {
          this.studentId = activeLink.studentId || "";
          this.studentName = activeLink.studentName || activeLink.studentId || "";
          this.dateOfBirth = activeLink.dateOfBirth || "";
          this.keyStage = activeLink.keyStage || "";
        }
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

  private async loadSelectedChildGuardianAccess(): Promise<void> {
    const childLink = this.selectedChildProfileLink();

    this.childGuardianAccess = [];

    if (!childLink || !this.canCreateGuardianLink(childLink)) {
      this.loadingGuardianAccess = false;
      this.refreshView();
      return;
    }

    this.loadingGuardianAccess = true;
    this.refreshView();

    try {
      const response = await this.auth.withAccessToken((token) =>
        firstValueFrom(this.api.listChildGuardians(token, childLink._id))
      );

      if (this.selectedChildProfileLinkId === childLink._id) {
        this.childGuardianAccess = response.data;
      }
    } catch (error) {
      this.guardianLinkError = this.auth.readError(error);
    } finally {
      this.loadingGuardianAccess = false;
      this.refreshView();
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

  private refreshView(): void {
    this.cdr.detectChanges();
  }

  private async copyCode(code: string, target: "guardian" | "tutor"): Promise<void> {
    const trimmedCode = code.trim();

    if (!trimmedCode) {
      return;
    }

    try {
      await this.writeClipboard(trimmedCode);

      if (target === "guardian") {
        this.guardianLinkError = "";
        this.guardianLinkMessage = "Add guardian code copied.";
      } else {
        this.linkError = "";
        this.studentLinkMessage = "Tutor invite code copied.";
      }
    } catch {
      const message = "Could not copy the code. Select it and copy it manually.";

      if (target === "guardian") {
        this.guardianLinkError = message;
      } else {
        this.linkError = message;
      }
    } finally {
      this.refreshView();
    }
  }

  private async writeClipboard(value: string): Promise<void> {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return;
    }

    const textArea = document.createElement("textarea");
    textArea.value = value;
    textArea.setAttribute("readonly", "true");
    textArea.style.position = "fixed";
    textArea.style.opacity = "0";
    document.body.appendChild(textArea);
    textArea.select();

    try {
      document.execCommand("copy");
    } finally {
      document.body.removeChild(textArea);
    }
  }

  childAge(link: ChildLink): number | undefined {
    if (link.dateOfBirth) {
      return this.calculateAge(link.dateOfBirth);
    }

    return link.age;
  }

  selectedChildAge(): number | undefined {
    return this.calculateAge(this.dateOfBirth);
  }

  private calculateAge(dateOfBirth: string): number | undefined {
    const trimmed = dateOfBirth.trim();

    if (!trimmed) {
      return undefined;
    }

    const [year, month, day] = trimmed.split("-").map(Number);

    if (!year || !month || !day) {
      return undefined;
    }

    const date = new Date(`${trimmed}T00:00:00.000Z`);

    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== trimmed) {
      return undefined;
    }

    const today = new Date();

    if (date.getTime() > today.getTime()) {
      return undefined;
    }

    let age = today.getFullYear() - year;
    const monthDelta = today.getMonth() + 1 - month;

    if (monthDelta < 0 || (monthDelta === 0 && today.getDate() < day)) {
      age -= 1;
    }

    return age >= 0 ? age : undefined;
  }

  async logout(): Promise<void> {
    await this.auth.logout();
    await this.router.navigateByUrl("/login", { replaceUrl: true });
  }
}
