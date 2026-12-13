import type { Metadata } from "next";
import { Header } from "@/components/layout/Header";
import { SearchBox } from "@/components/search/SearchBox";
import { AssistantPanel } from "@/components/assistant/AssistantPanel";
import "./globals.css";

export const metadata: Metadata = {
  title: "CyberMap",
  description: "A map of free, verified cybersecurity learning resources",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen">
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <Header search={<SearchBox />} />
        <main id="main">{children}</main>
        <AssistantPanel />
      </body>
    </html>
  );
}
