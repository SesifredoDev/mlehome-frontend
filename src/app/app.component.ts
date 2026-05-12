import { Component } from "@angular/core";
import { IonApp, IonRouterOutlet } from "@ionic/angular/standalone";
import { addIcons } from "ionicons";
import {
  addOutline,
  barChartOutline,
  cameraOutline,
  documentTextOutline,
  filterOutline,
  homeOutline,
  keyOutline,
  linkOutline,
  locationOutline,
  lockClosedOutline,
  logOutOutline,
  peopleOutline,
  personAddOutline,
  personCircleOutline,
  pulseOutline,
  readerOutline,
  refreshOutline,
  saveOutline,
  settingsOutline,
  shieldCheckmarkOutline,
  statsChartOutline,
  timeOutline,
  walletOutline
} from "ionicons/icons";

@Component({
  selector: "app-root",
  standalone: true,
  imports: [IonApp, IonRouterOutlet],
  template: `
    <ion-app>
      <ion-router-outlet></ion-router-outlet>
    </ion-app>
  `
})
export class AppComponent {
  constructor() {
    addIcons({
      addOutline,
      barChartOutline,
      cameraOutline,
      documentTextOutline,
      filterOutline,
      homeOutline,
      keyOutline,
      linkOutline,
      locationOutline,
      lockClosedOutline,
      logOutOutline,
      peopleOutline,
      personAddOutline,
      personCircleOutline,
      pulseOutline,
      readerOutline,
      refreshOutline,
      saveOutline,
      settingsOutline,
      shieldCheckmarkOutline,
      statsChartOutline,
      timeOutline,
      walletOutline
    });
  }
}
