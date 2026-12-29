import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "ویرایش آگهی | یه خونه",
  robots: {
    index: false,
    follow: false,
  },
};

export default function EditPropertyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
