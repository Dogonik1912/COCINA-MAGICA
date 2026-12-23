import type { Metadata, Viewport } from "next";
import "./globals.css";
import RegisterServiceWorker from "./register-sw";

const shareImage = "https://cocina-magica-elgallegodogonik5-4647.vercel.app/images/cocina-magica-header.webp";

export const metadata: Metadata = {
  title: "Cocina Mágica | Ideas ricas con lo que tenés",
  description: "Descubrí qué cocinar con los ingredientes que ya tenés en casa.",
  applicationName: "Cocina Mágica",
  manifest: "/manifest.webmanifest",
  openGraph: {
    type: "website",
    locale: "es_AR",
    url: "https://cocina-magica-elgallegodogonik5-4647.vercel.app/",
    siteName: "Cocina Mágica",
    title: "Cocina Mágica | Ideas ricas con lo que tenés",
    description: "Descubrí qué cocinar con los ingredientes que ya tenés en casa.",
    images: [{ url: shareImage, width: 1200, height: 630, alt: "Cocina Mágica: ingredientes y platos caseros" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Cocina Mágica | Ideas ricas con lo que tenés",
    description: "Descubrí qué cocinar con los ingredientes que ya tenés en casa.",
    images: [shareImage],
  },
  appleWebApp: { capable: true, title: "Cocina Mágica", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#fff8ee",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es-AR">
      <body>
        <RegisterServiceWorker />
        {children}
      </body>
    </html>
  );
}
