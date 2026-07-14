import { Metadata } from "next";
import { SettingsProvider } from "@/contexts/settings-context";
import { SettingsLayoutComponent } from "@/components/settings";

export const metadata: Metadata = {
  title: "Settings",
  description: "Configure global settings for the MA Trading Bot.",
  robots: { index: false, follow: false },
};

export default function SettingsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SettingsProvider>
      <SettingsLayoutComponent>
        {children}
      </SettingsLayoutComponent>
    </SettingsProvider>
  );
}
