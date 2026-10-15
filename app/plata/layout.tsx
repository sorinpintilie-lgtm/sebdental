import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Status plată",
  robots: { index: false, follow: false },
};

export default function PlataLayout({ children }: { children: React.ReactNode }) {
  return children;
}
