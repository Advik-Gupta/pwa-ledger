import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import "./globals.css";

const splash: [number, number, number, number][] = [
  [1320, 2868, 440, 956],
  [1290, 2796, 430, 932],
  [1206, 2622, 402, 874],
  [1284, 2778, 428, 926],
  [1179, 2556, 393, 852],
  [1170, 2532, 390, 844],
  [1125, 2436, 375, 812],
  [828, 1792, 414, 896],
  [750, 1334, 375, 667],
];

const startupImage = splash.flatMap(([w, h, cssW, cssH]) =>
  (["light", "dark"] as const).map((theme) => ({
    url: `/splash/${theme}-${w}x${h}.png`,
    media: `(device-width: ${cssW}px) and (device-height: ${cssH}px) and (-webkit-device-pixel-ratio: ${Math.round(w / cssW)}) and (orientation: portrait) and (prefers-color-scheme: ${theme})`,
  })),
);

export const metadata: Metadata = {
  title: "Pocket Ledger",
  description: "A private, offline money tracker for splits, spending and bills.",
  applicationName: "Pocket Ledger",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [{ url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
  appleWebApp: { capable: true, title: "Ledger", statusBarStyle: "default", startupImage },
  formatDetection: { telephone: false, email: false, address: false },
  other: { "mobile-web-app-capable": "yes" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  interactiveWidget: "resizes-visual",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FAFAF9" },
    { media: "(prefers-color-scheme: dark)", color: "#111111" },
  ],
};

const themeScript = `try{if(location.pathname==="/"&&!location.search&&localStorage.length===0&&!matchMedia("(display-mode: standalone)").matches&&!navigator.standalone){location.replace("/welcome")}}catch(e){}try{var t=localStorage.getItem("theme")||"system";var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.dataset.theme=d?"dark":"light"}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" className={GeistSans.variable} data-theme="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
