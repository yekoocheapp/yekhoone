import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "پنل عملیات داخلی",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default function InternalOpsPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
