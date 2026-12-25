import type { Metadata, Viewport } from "next";
import "./globals.css";
import RegisterServiceWorker from "./register-sw";

const shareImage = "https://cocina-magica.vercel.app/images/cocina-magica-header.webp";

export const metadata: Metadata = {
  metadataBase: new URL("https://cocina-magica.vercel.app"),
  title: "Cocina Mágica",
  description: "Descubrí qué cocinar con los ingredientes que ya tenés en casa.",
  applicationName: "Cocina Mágica",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    shortcut: ["/icon.svg"],
    apple: [{ url: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  },
  openGraph: {
    type: "website",
    locale: "es_AR",
    url: "https://cocina-magica.vercel.app/",
    siteName: "Cocina Mágica",
    title: "Cocina Mágica",
    images: [{ url: shareImage, width: 1200, height: 630, alt: "Cocina Mágica" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Cocina Mágica",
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
