import { computed, effect, Injectable, signal } from "@angular/core";

import { ChildLink, ChildProfile, DiaryStats } from "../models";
import { AuthService } from "./auth.service";

type SaveProfileInput = Pick<ChildProfile, "id" | "name" | "keyStage" | "year"> &
  Partial<Pick<ChildProfile, "age" | "canLog" | "dateOfBirth">>;

@Injectable({ providedIn: "root" })
export class StudentContextService {
  readonly profile = signal<ChildProfile | null>(null);
  readonly studentId = computed(() => this.profile()?.id ?? null);

  constructor(private readonly auth: AuthService) {
    this.profile.set(this.readSavedProfile());

    effect(() => {
      this.auth.account()?._id;
      this.profile.set(this.readSavedProfile());
    });
  }

  currentStudentId(): string | null {
    return this.studentId();
  }

  currentProfile(): ChildProfile | null {
    return this.profile();
  }

  saveProfile(profile: SaveProfileInput): void {
    const studentId = profile.id.trim();

    if (!studentId) {
      this.clearProfile();
      return;
    }

    localStorage.setItem(this.storageKey("id"), studentId);
    localStorage.setItem(this.storageKey("name"), profile.name.trim() || studentId);
    this.saveOptionalString("dateOfBirth", profile.dateOfBirth);
    this.saveAge(profile.age);
    localStorage.setItem(this.storageKey("keyStage"), profile.keyStage.trim());
    localStorage.setItem(this.storageKey("year"), profile.year.trim());
    localStorage.setItem(this.storageKey("canLog"), String(profile.canLog ?? true));
    this.profile.set({
      id: studentId,
      name: profile.name.trim() || studentId,
      dateOfBirth: profile.dateOfBirth,
      age: profile.age,
      keyStage: profile.keyStage.trim(),
      year: profile.year.trim(),
      canLog: profile.canLog ?? true
    });
  }

  clearProfile(): void {
    localStorage.removeItem(this.storageKey("id"));
    localStorage.removeItem(this.storageKey("name"));
    localStorage.removeItem(this.storageKey("dateOfBirth"));
    localStorage.removeItem(this.storageKey("age"));
    localStorage.removeItem(this.storageKey("keyStage"));
    localStorage.removeItem(this.storageKey("year"));
    localStorage.removeItem(this.storageKey("canLog"));
    this.profile.set(null);
  }

  selectStudent(studentId: string, name = studentId): void {
    this.saveProfile({
      id: studentId,
      name,
      keyStage: "",
      year: ""
    });
  }

  selectChildLink(link: ChildLink): void {
    if (!link.studentId) {
      this.clearProfile();
      return;
    }

    this.saveProfile({
      id: link.studentId,
      name: link.studentName || link.studentId,
      dateOfBirth: link.dateOfBirth,
      age: this.ageFromChildLink(link),
      keyStage: link.keyStage || "",
      year: link.year || "",
      canLog: link.status === "active" && link.canLogEntries
    });
  }

  profileFromChildLink(link: ChildLink): ChildProfile {
    const studentId = link.studentId || link._id;

    return {
      id: studentId,
      name: link.studentName || studentId,
      dateOfBirth: link.dateOfBirth,
      age: this.ageFromChildLink(link),
      keyStage: link.keyStage || "",
      year: link.year || "",
      canLog: link.status === "active" && link.canLogEntries
    };
  }

  emptyStats(studentId = this.currentStudentId() ?? ""): DiaryStats {
    return {
      studentId,
      totalMinutes: 0,
      totalHours: 0,
      entryCount: 0,
      externalTutorMinutes: 0,
      subjectBreakdown: [],
      generatedAt: new Date().toISOString()
    };
  }

  private storageKey(field: string): string {
    const accountId = this.auth.account()?._id ?? "local";
    return `mlehome.student.${accountId}.${field}`;
  }

  private readSavedProfile(): ChildProfile | null {
    const studentId = localStorage.getItem(this.storageKey("id"))?.trim();

    if (!studentId) {
      return null;
    }

    return {
      id: studentId,
      name: localStorage.getItem(this.storageKey("name")) || studentId,
      dateOfBirth: localStorage.getItem(this.storageKey("dateOfBirth")) || undefined,
      age: this.readAge(),
      keyStage: localStorage.getItem(this.storageKey("keyStage")) || "",
      year: localStorage.getItem(this.storageKey("year")) || "",
      canLog: this.readCanLog()
    };
  }

  private readCanLog(): boolean {
    const saved = localStorage.getItem(this.storageKey("canLog"));
    return saved === null ? true : saved === "true";
  }

  private readAge(): number | undefined {
    const saved = localStorage.getItem(this.storageKey("age"));

    if (!saved) {
      return undefined;
    }

    const age = Number(saved);
    return Number.isFinite(age) ? age : undefined;
  }

  private saveAge(age: number | undefined): void {
    if (age === undefined || age === null || !Number.isFinite(age)) {
      localStorage.removeItem(this.storageKey("age"));
      return;
    }

    localStorage.setItem(this.storageKey("age"), String(age));
  }

  private saveOptionalString(field: string, value: string | undefined): void {
    const trimmed = value?.trim();

    if (!trimmed) {
      localStorage.removeItem(this.storageKey(field));
      return;
    }

    localStorage.setItem(this.storageKey(field), trimmed);
  }

  private ageFromChildLink(link: ChildLink): number | undefined {
    if (link.dateOfBirth) {
      return calculateAge(link.dateOfBirth);
    }

    return link.age;
  }
}

function calculateAge(dateOfBirth: string): number | undefined {
  const [year, month, day] = dateOfBirth.split("-").map(Number);

  if (!year || !month || !day) {
    return undefined;
  }

  const today = new Date();
  let age = today.getFullYear() - year;
  const monthDelta = today.getMonth() + 1 - month;

  if (monthDelta < 0 || (monthDelta === 0 && today.getDate() < day)) {
    age -= 1;
  }

  return age >= 0 ? age : undefined;
}
