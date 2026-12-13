import type { Metadata } from "next";
import { Anton, Geist_Mono, Space_Grotesk } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/components/auth/auth-provider";
import { ThemeProvider } from "@/components/theme-provider";
import "./globals.css";

// Fonturile din prototip (docs/prototip.html): Space Grotesk pentru text, Anton pentru titlurile mari (font-display).
const spaceGrotesk = Space_Grotesk({
  variable: "--font-sans",
  subsets: ["latin", "latin-ext"],
});

const anton = Anton({
  variable: "--font-anton",
  weight: "400",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "StarNow",
  description:
    "O zi de filmare. O lansare întreagă. Clipuri pentru artist și kituri oficiale pentru fan page-uri.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ro"
      suppressHydrationWarning
      className={`${spaceGrotesk.variable} ${anton.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <ThemeProvider>
          {/* Luminile verzi din fundal (globals.css → .sn-lights) */}
          <div className="sn-lights" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
          <AuthProvider>
            <TooltipProvider>{children}</TooltipProvider>
          </AuthProvider>
          {/* Notificări: import { toast } from "sonner"; toast.success("Drop primit!") */}
          <Toaster position="top-center" richColors />
          {/* Notificările montajului (reel-uri gata, analiză terminată, montaj eșuat): jos, în dreapta */}
          <Toaster id="jobs" position="bottom-right" richColors />
        </ThemeProvider>
      </body>
    </html>
  );
}
