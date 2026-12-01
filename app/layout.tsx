import type { Metadata } from "next";
import "./globals.css";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";

export const metadata: Metadata = {
  title: "Codicil",
  description: "Seal a letter and a bequest for the people you love, on a public ledger, under ML-KEM-1024. It opens only after you go quiet, only for the heir you named, and never for a quantum computer.",
  openGraph: { title: "Codicil", description: "Seal it now. It opens when you go quiet.", images: ["/art/hero-1200.jpg"] },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen">
        <Nav />
        <main className="relative z-10">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
