/* Entry point for the static preview: the real PitFlow screens, routed by #hash. */
import { createRoot } from "react-dom/client";
import AppShell from "@/components/AppShell";
import { usePath } from "./shims/router";
import Dashboard from "@/app/page";
import Customers from "@/app/customers/page";
import Vehicles from "@/app/vehicles/page";
import Quotes from "@/app/quotes/page";
import Stock from "@/app/stock/page";
import Bookings from "@/app/bookings/page";
import Sales from "@/app/sales/page";
import Purchases from "@/app/purchases/page";
import Team from "@/app/team/page";
import Suppliers from "@/app/suppliers/page";
import Reports from "@/app/reports/page";

const PAGES: Record<string, () => React.ReactElement> = {
  "/": Dashboard,
  "/customers": Customers,
  "/vehicles": Vehicles,
  "/quotes": Quotes,
  "/stock": Stock,
  "/bookings": Bookings,
  "/sales": Sales,
  "/purchases": Purchases,
  "/team": Team,
  "/suppliers": Suppliers,
  "/reports": Reports,
};

function App() {
  const path = usePath();
  const Page = PAGES[path] ?? Dashboard;
  return (
    <AppShell>
      <Page />
    </AppShell>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
