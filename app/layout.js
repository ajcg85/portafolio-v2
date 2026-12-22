import "./globals.css";
import { Provider } from "../components/Provider";

export const metadata = { title: "Portafolio", description: "Todas tus inversiones, tu retiro y tus seguros en un solo lugar.", robots: { index: false }, appleWebApp: { capable: true, title: "Portafolio" } };
export const viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: [{ media: "(prefers-color-scheme: light)", color: "#F2F2F7" }, { media: "(prefers-color-scheme: dark)", color: "#000000" }] };

export default function Layout({ children }) {
  return <html lang="es-MX"><body><Provider>{children}</Provider></body></html>;
}
