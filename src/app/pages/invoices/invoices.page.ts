import { CurrencyPipe, DatePipe, NgFor } from "@angular/common";
import { Component } from "@angular/core";
import { IonicModule } from "@ionic/angular";

import { invoices } from "../../data/mock-data";
import { Invoice } from "../../models";

@Component({
  selector: "app-invoices-page",
  standalone: true,
  imports: [CurrencyPipe, DatePipe, IonicModule, NgFor],
  templateUrl: "./invoices.page.html",
  styleUrl: "./invoices.page.css"
})
export class InvoicesPage {
  invoiceList: Invoice[] = invoices;

  statusColor(status: Invoice["status"]): string {
    return status === "paid" ? "success" : status === "overdue" ? "danger" : "warning";
  }
}
