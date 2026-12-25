import type { Metadata } from "next";
import { Space_Grotesk, Instrument_Serif, IBM_Plex_Mono } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const grotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-grotesk" });
const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", style: "italic", variable: "--font-serif" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-mono" });

export const metadata: Metadata = { title: "DEVSCOPE", description: "Scattered profiles. One verified score." };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${grotesk.variable} ${serif.variable} ${mono.variable}`}>
      <body className="font-sans antialiased">
        <header className="flex items-center justify-between px-6 py-5 max-w-[1240px] mx-auto">
          <Link href="/" className="font-mono tracking-widest">{"// DEVSCOPE"}</Link>
          <nav className="flex gap-3 items-center">
            <Link href="/login" className="text-muted hover:text-white">Log in</Link>
            <Link href="/login" className="bg-white text-electric rounded-full px-5 py-2 min-h-[40px] inline-flex items-center">Get started</Link>
          </nav>
        </header>
        <main>{children}</main>
        <footer className="overflow-hidden mt-24">
          <div aria-hidden className="text-electric font-bold leading-none text-[18vw] whitespace-nowrap translate-y-[30%] select-none">DEVSCOPE</div>
        </footer>
      </body>
    </html>
  );
}
