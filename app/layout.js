import "./globals.css";

export const metadata = {
  title: "Urban Eats (Pvt) Ltd • Admin Portal",
  description: "Operations, Catering & Grab N Go Management Portal for Urban Eats (Pvt) Ltd.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
