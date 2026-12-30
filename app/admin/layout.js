export const metadata = {
  title: "Property Admin",
  manifest: "/admin-manifest.json",
  robots: {
    index: false,
    follow: false,
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Property Admin",
  },
};

import AdminLanguageProvider from "./_components/AdminLanguageProvider";

export default function AdminLayout({ children }) {
  return <AdminLanguageProvider>{children}</AdminLanguageProvider>;
}
