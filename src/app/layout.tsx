import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Bảng giá nhựa thế giới",
  description: "Giá PP, PE, PVC, PET và nguyên liệu nhựa theo sàn, quy đổi sang VND",
};

export const viewport: Viewport = { themeColor: "#0b0f17" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
