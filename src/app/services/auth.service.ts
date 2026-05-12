import { Injectable, signal } from "@angular/core";
import { firstValueFrom } from "rxjs";

import { AuthTokenSet, PublicAccount } from "../models";
import { ApiService, RegisterAccountRequest } from "./api.service";

@Injectable({ providedIn: "root" })
export class AuthService {
  private readonly storageKey = "mlehome.auth";

  readonly account = signal<PublicAccount | null>(null);
  readonly tokenSet = signal<AuthTokenSet | null>(null);
  readonly loading = signal(false);

  constructor(private readonly api: ApiService) {
    this.restoreSession();
  }

  isAuthenticated(): boolean {
    return Boolean(this.tokenSet()?.accessToken && this.account());
  }

  accessToken(): string | null {
    return this.tokenSet()?.accessToken ?? null;
  }

  async withAccessToken<T>(loader: (accessToken: string) => Promise<T>): Promise<T> {
    const token = await this.usableAccessToken();

    if (!token) {
      throw new Error("No active session.");
    }

    try {
      return await loader(token);
    } catch (error) {
      if (!this.isUnauthorized(error)) {
        throw error;
      }

      const refreshed = await this.refreshSession();

      if (!refreshed) {
        throw error;
      }

      return loader(refreshed.accessToken);
    }
  }

  async signup(payload: RegisterAccountRequest): Promise<AuthTokenSet> {
    await firstValueFrom(this.api.registerAccount(payload));
    return this.login(payload.email, payload.password);
  }

  async login(email: string, password: string): Promise<AuthTokenSet> {
    this.loading.set(true);

    try {
      const response = await firstValueFrom(this.api.login({ email, password }));
      this.setTokenSet(response.data);
      return response.data;
    } finally {
      this.loading.set(false);
    }
  }

  async refreshSession(): Promise<AuthTokenSet | null> {
    const refreshToken = this.tokenSet()?.refreshToken;

    if (!refreshToken) {
      return null;
    }

    try {
      const response = await firstValueFrom(this.api.refresh(refreshToken));
      this.setTokenSet(response.data);
      return response.data;
    } catch {
      this.clearLocalSession();
      return null;
    }
  }

  async loadCurrentAccount(): Promise<PublicAccount | null> {
    const accessToken = this.accessToken();

    if (!accessToken) {
      return null;
    }

    try {
      const response = await firstValueFrom(this.api.me(accessToken));
      this.account.set(response.data);
      return response.data;
    } catch {
      const refreshed = await this.refreshSession();
      return refreshed?.account ?? null;
    }
  }

  async logout(): Promise<void> {
    const refreshToken = this.tokenSet()?.refreshToken;
    this.clearLocalSession();
    this.loading.set(false);

    if (refreshToken) {
      void firstValueFrom(this.api.logout(refreshToken)).catch(() => undefined);
    }
  }

  readError(error: unknown): string {
    if (typeof error === "object" && error && "error" in error) {
      const maybeHttp = error as {
        status?: number;
        error?: { message?: string; error?: { message?: string } };
      };

      if (maybeHttp.status === 0) {
        return `Cannot reach the backend at ${this.api.getBackendRootUrl()}.`;
      }

      return maybeHttp.error?.message ?? maybeHttp.error?.error?.message ?? "The request failed.";
    }

    return "The request failed.";
  }

  private async usableAccessToken(): Promise<string | null> {
    const tokenSet = this.tokenSet();

    if (!tokenSet) {
      return null;
    }

    const expiresInMs = new Date(tokenSet.accessTokenExpiresAt).getTime() - Date.now();

    if (expiresInMs <= 30_000) {
      return (await this.refreshSession())?.accessToken ?? null;
    }

    return tokenSet.accessToken;
  }

  private isUnauthorized(error: unknown): boolean {
    return (
      typeof error === "object" &&
      error !== null &&
      "status" in error &&
      (error as { status?: unknown }).status === 401
    );
  }

  private restoreSession(): void {
    const stored = localStorage.getItem(this.storageKey);

    if (!stored) {
      return;
    }

    try {
      const parsed = JSON.parse(stored) as AuthTokenSet;
      this.setTokenSet(parsed, false);
      void this.loadCurrentAccount();
    } catch {
      this.clearLocalSession();
    }
  }

  private setTokenSet(tokenSet: AuthTokenSet, persist = true): void {
    this.tokenSet.set(tokenSet);
    this.account.set(tokenSet.account);

    if (persist) {
      localStorage.setItem(this.storageKey, JSON.stringify(tokenSet));
    }
  }

  private clearLocalSession(): void {
    this.tokenSet.set(null);
    this.account.set(null);
    localStorage.removeItem(this.storageKey);
  }
}
