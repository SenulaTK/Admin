import "./globals.css";

export const metadata = {
  title: "Property Admin Starter",
  description: "Standalone unbranded admin dashboard starter.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
