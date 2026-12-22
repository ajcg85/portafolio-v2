import "@fontsource-variable/albert-sans";
import "./globals.css";
import { Provider } from "../components/Provider";

export const metadata = { title: "Portafolio", description: "Todas tus inversiones, tu retiro y tus seguros en un solo lugar.", robots: { index: false } };
export const viewport = { width: "device-width", initialScale: 1, themeColor: "#DDE7F5" };

export default function Layout({ children }) {
  return <html lang="es-MX"><body><Provider>{children}</Provider></body></html>;
}
