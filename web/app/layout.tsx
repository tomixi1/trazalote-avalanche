import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

const descripcion =
  "Registro inmutable de las etapas de un lote de exportación (producción, transporte y recepción) en Avalanche. Verificable por cualquiera, sin wallet.";

export const metadata: Metadata = {
  metadataBase: new URL("https://trazalote-avalanche.vercel.app"),
  title: "TrazaLote · Trazabilidad de lotes en Avalanche",
  description: descripcion,
  openGraph: {
    title: "TrazaLote · Trazabilidad que nadie puede alterar",
    description: descripcion,
    url: "/",
    siteName: "TrazaLote",
    locale: "es_CL",
    type: "website",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full font-sans text-[14px]">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
