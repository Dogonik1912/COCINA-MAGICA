import type { Metadata, Viewport } from "next";
import "./globals.css";
import RegisterServiceWorker from "./register-sw";
import Script from "next/script";

const shareImage = "https://cocina-magica.vercel.app/images/cocina-magica-header.webp";

export const metadata: Metadata = {
  metadataBase: new URL("https://cocina-magica.vercel.app"),
  title: "Cocina Mágica",
  description: "Explorá 54.843 recetas históricas de cocinas del mundo y descubrí innumerables combinaciones con los ingredientes que tenés en casa. Cocina Mágica te ayuda a encontrar qué preparar cada día.",
  applicationName: "Cocina Mágica",
  other: { "google-adsense-account": "ca-pub-4641503862877329" },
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
    title: "Cocina Mágica App",
    description: "54.843 recetas históricas de cocinas del mundo y muchísimas combinaciones posibles con los ingredientes que tenés en casa. Encontrá inspiración para cada comida.",
    images: [{ url: shareImage, width: 1200, height: 630, alt: "Cocina Mágica" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Cocina Mágica App",
    description: "54.843 recetas del mundo y combinaciones creativas con lo que tenés en casa.",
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
        <Script
          id="google-adsense-account"
          async
          strategy="beforeInteractive"
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4641503862877329"
          crossOrigin="anonymous"
        />
        <RegisterServiceWorker />
        {children}
      </body>
    </html>
  );
}
