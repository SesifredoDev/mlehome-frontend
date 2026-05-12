import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, Router, RouterModule } from "@angular/router";
import { IonicModule } from "@ionic/angular";

import { AuthService } from "../../services/auth.service";

@Component({
  selector: "app-login-page",
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule, RouterModule],
  templateUrl: "./login.page.html",
  styleUrl: "./login.page.css"
})
export class LoginPage implements OnInit {
  email = "";
  password = "";
  errorMessage = "";
  isSubmitting = false;
  childLink = "";

  constructor(
    private readonly auth: AuthService,
    private readonly route: ActivatedRoute,
    private readonly router: Router
  ) {}

  ngOnInit(): void {
    this.childLink = this.route.snapshot.queryParamMap.get("childLink") || "";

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

    if (role === "child" && this.childLink) {
      return this.router.navigate(["/app/settings"], {
        queryParams: { childLink: this.childLink },
        replaceUrl: true
      });
    }

    return this.router.navigateByUrl(role === "tutor" ? "/app/tutor" : "/app/home", {
      replaceUrl: true
    });
  }
}
