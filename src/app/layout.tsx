import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import { FloatingChatGPTLink } from "@/components/ChatGPTLink";
import { AuthProvider } from "@/components/providers/AuthProvider";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://dentally.reline.me"),
  title: "Reline Dental — AI Dental Practice Management & ChatGPT MCP",
  description:
    "Cloud dental practice management with AI clinical notes, online patient booking, and ChatGPT MCP integration for practices in the UK, Ireland, Australia, and Canada.",
  keywords: [
    "dental practice management software",
    "AI dental clinical notes",
    "ChatGPT dental MCP",
    "dental online booking",
    "dental patient portal",
    "dental CRM software UK Ireland Australia Canada",
  ],
  openGraph: {
    title: "Reline Dental — AI Dental Practice Management & ChatGPT MCP",
    description:
      "Manage patient records, AI clinical notes, online booking, and payments in one workspace connected to ChatGPT.",
    url: "https://dentally.reline.me",
    siteName: "Reline Dental",
    type: "website",
  },
  verification: {
    other: {
      "msvalidate.01": "1371025E689D6CBBCE619167C47D519E",
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`scroll-smooth ${plusJakartaSans.variable}`}
    >
      <head>
        <Script id="microsoft-clarity" strategy="beforeInteractive">
          {`(function(c,l,a,r,i,t,y){
        c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
        t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
        y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
    })(window, document, "clarity", "script", "zy1o0soagn");`}
        </Script>
      </head>
      <body className="min-h-screen bg-[#FBF9F1] text-[#1E2D2B] selection:bg-[#BDDBD1] selection:text-[#162321] font-sans antialiased">
        <AuthProvider>{children}</AuthProvider>
        <FloatingChatGPTLink />
      </body>
    </html>
  );
}

