import { CommonModule } from "@angular/common";
import { Component } from "@angular/core";
import { RouterModule } from "@angular/router";
import { IonicModule } from "@ionic/angular";

import { AuthService } from "../../services/auth.service";

@Component({
  selector: "app-tabs-page",
  standalone: true,
  imports: [CommonModule, IonicModule, RouterModule],
  templateUrl: "./tabs.page.html",
  styleUrl: "./tabs.page.css"
})
export class TabsPage {
  constructor(private readonly auth: AuthService) {}

  isTutor(): boolean {
    return this.auth.account()?.role === "tutor";
  }
}
