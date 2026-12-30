export const metadata = {
  title: "Urban Eats Admin • Catering & Grab N Go",
  manifest: "/admin-manifest.json",
  robots: {
    index: false,
    follow: false,
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Urban Eats Admin",
  },
};

import AdminLanguageProvider from "./_components/AdminLanguageProvider";

export default function AdminLayout({ children }) {
  return <AdminLanguageProvider>{children}</AdminLanguageProvider>;
}
