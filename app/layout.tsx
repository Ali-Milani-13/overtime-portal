import type { Metadata, Viewport } from "next";
// Source Sans 3 is self-hosted. No request is made to a third-party font service.
import "@fontsource-variable/source-sans-3";
import "./globals.css";
import "./ui-refinement.css";
import Providers from "./providers";

export const metadata: Metadata = {
  title: {
    default: "Meridian",
    template: "%s | Meridian",
  },
  description: "Working time and overtime for a European organisation.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#102033",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" dir="ltr" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem("meridian-theme");if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";if(t==="dark")document.documentElement.classList.add("dark");document.documentElement.style.colorScheme=t;var l=localStorage.getItem("meridian-lang");if(l==="ru"||l==="uk"||l==="en")document.documentElement.lang=l;}catch(e){}})();`,
          }}
        />
      </head>
      <body className="min-h-dvh antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
