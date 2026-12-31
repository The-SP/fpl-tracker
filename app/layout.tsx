import { IBM_Plex_Mono, Montserrat } from "next/font/google"
import localFont from "next/font/local"
import type { Metadata } from "next"

import "./globals.css"
import { ThemeProvider } from "@/components/theme-provider"
import { cn } from "@/lib/utils"

// All pages read live data from the database; render them per request.
export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Weekly Pot | FPL Tracker",
  description: "Fantasy Premier League weekly pot winners and results.",
  twitter: {
    card: "summary_large_image",
  },
}

const montserrat = Montserrat({ subsets: ["latin"], variable: "--font-sans" })

// Bundled from npm: Google can serve this font from URLs that next/font/google
// fails to parse, which breaks the build.
const display = localFont({
  src: "../node_modules/@fontsource-variable/big-shoulders/files/big-shoulders-latin-wght-normal.woff2",
  weight: "100 900",
  fallback: ["Arial", "sans-serif"],
  adjustFontFallback: false,
  variable: "--font-display",
})

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono",
})

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn("antialiased", display.variable, plexMono.variable, "font-sans", montserrat.variable)}
    >
      <body className="font-sans antialiased">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          {children}
        </ThemeProvider>
      </body>
    </html>
  )
}
