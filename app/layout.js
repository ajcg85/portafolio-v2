import "./globals.css";
import localFont from "next/font/local";
import { Provider } from "../components/Provider";

const onest = localFont({ src: "./fonts/onest.woff2", weight: "100 900", variable: "--onest" });
export const metadata = { title: "Kordanza", description: "Todo tu dinero, en orden: inversiones, retiro y seguros en un solo lugar.", robots: { index: false }, appleWebApp: { capable: true, title: "Kordanza" } };
export const viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: [{ media: "(prefers-color-scheme: light)", color: "#F1F2F4" }, { media: "(prefers-color-scheme: dark)", color: "#0B0C0F" }] };

export default function Layout({ children }) {
  return <html lang="es-MX" className={onest.variable}><body><Provider>{children}</Provider></body></html>;
}
