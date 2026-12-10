import type { Metadata, Viewport } from "next";
import { Anton, Archivo, Inter } from "next/font/google";
import { headers } from "next/headers";
import { site } from "@/config/site";
import "./globals.css";

// Fontes baixadas no build e servidas pelo próprio site (sem requisições ao Google).
const archivo = Archivo({ subsets: ["latin"], variable: "--font-archivo", display: "swap" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const anton = Anton({ subsets: ["latin"], weight: "400", variable: "--font-anton", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL || "http://localhost:3000"),
  title: {
    default: `${site.name} | Seminovos em Ingleses – Florianópolis`,
    template: `%s | ${site.name}`,
  },
  description: site.description,
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: site.name,
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  colorScheme: "light",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Ler os cabeçalhos torna toda página dinâmica: necessário para o Next aplicar o nonce
  // da CSP (gerado em src/proxy.ts) aos seus scripts. Páginas estáticas ficariam sem nonce.
  await headers();
  return (
    <html lang="pt-BR" className={`${archivo.variable} ${inter.variable} ${anton.variable}`}>
      <body>{children}</body>
    </html>
  );
}
