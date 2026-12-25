import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { ThemeProvider } from "@/components/ThemeProvider";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import "./globals.css";

export const metadata: Metadata = {
  title: "Intervals — polyphasic sleep tracker",
  description:
    "Log core sleeps and naps, rate energy and mood, and see your polyphasic schedule adherence at a glance.",
  applicationName: "Intervals",
  manifest: "/manifest.webmanifest",
  formatDetection: { telephone: false, date: false, address: false, email: false },
  appleWebApp: {
    capable: true,
    title: "Intervals",
    statusBarStyle: "black-translucent",
  },
  openGraph: {
    title: "Intervals — polyphasic sleep tracker",
    description:
      "Log core sleeps and naps, rate energy and mood, and see your polyphasic schedule adherence at a glance.",
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "Intervals — polyphasic sleep tracker",
    description:
      "Log core sleeps and naps, rate energy and mood, and see your polyphasic schedule adherence at a glance.",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8f7fb" },
    { media: "(prefers-color-scheme: dark)", color: "#12101f" },
  ],
};

const themeScript = `(function(){try{var s=localStorage.getItem("theme");if(s!=="light"&&s!=="dark")s="system";var d=s==="system"?window.matchMedia("(prefers-color-scheme: dark)").matches:s==="dark";var r=document.documentElement;r.classList.remove("light","dark");r.classList.add(d?"dark":"light");r.style.colorScheme=d?"dark":"light"}catch(e){}})()`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="Intervals" />
      </head>
      <body>
        <ThemeProvider>
          {children}
          <ServiceWorkerRegister />
        </ThemeProvider>
      </body>
    </html>
  );
}
