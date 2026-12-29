import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "اتاق نشست آنلاین | یه خونه",
  robots: { index: false, follow: false },
};

export default function NeshasstLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
