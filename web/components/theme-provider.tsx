"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";

// Tema de zi și de noapte (clasa .dark pe <html>). Implicit noapte, ca până acum; alegerea rămâne pe dispozitiv.
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider attribute="class" defaultTheme="dark" enableSystem={false} disableTransitionOnChange>
      {children}
    </NextThemesProvider>
  );
}
