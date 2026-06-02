import { CommonModule } from "@angular/common";
import { Component } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { Router, RouterModule } from "@angular/router";
import { IonicModule } from "@ionic/angular";

import { AuthService } from "../../services/auth.service";

@Component({
  selector: "app-login-page",
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule, RouterModule],
  templateUrl: "./login.page.html",
  styleUrl: "./login.page.css"
})
export class LoginPage {
  email = "";
  password = "";
  errorMessage = "";
  isSubmitting = false;

  constructor(
    private readonly auth: AuthService,
    private readonly router: Router
  ) {}

  ionViewWillEnter(): void {
    if (this.auth.isAuthenticated()) {
      void this.navigateForRole();
    }
  }

  async submit(): Promise<void> {
    this.errorMessage = "";
    this.isSubmitting = true;

    try {
      await this.auth.login(this.email, this.password);
      await this.navigateForRole();
    } catch (error) {
      this.errorMessage = this.auth.readError(error);
    } finally {
      this.isSubmitting = false;
    }
  }

  private navigateForRole(): Promise<boolean> {
    const role = this.auth.account()?.role;

    return this.router.navigateByUrl(role === "tutor" ? "/app/tutor" : "/app/home", {
      replaceUrl: true
    });
  }
}
