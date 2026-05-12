import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, Router, RouterModule } from "@angular/router";
import { IonicModule } from "@ionic/angular";

import { AccountRole } from "../../models";
import { AuthService } from "../../services/auth.service";

@Component({
  selector: "app-signup-page",
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule, RouterModule],
  templateUrl: "./signup.page.html",
  styleUrl: "./signup.page.css"
})
export class SignupPage implements OnInit {
  role: Exclude<AccountRole, "integration"> = "parent";
  displayName = "";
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

    if (this.route.snapshot.queryParamMap.get("role") === "child") {
      this.role = "child";
    }

    if (this.auth.isAuthenticated()) {
      void this.navigateForRole();
    }
  }

  async submit(): Promise<void> {
    this.errorMessage = "";
    this.isSubmitting = true;

    try {
      await this.auth.signup({
        email: this.email,
        password: this.password,
        displayName: this.displayName || undefined,
        role: this.role
      });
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
