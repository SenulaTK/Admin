"use client";

import { LanguageProvider } from "../../context/LanguageContext";
import { ADMIN_NAMESPACES } from "../../context/adminTranslations";

export default function AdminLanguageProvider({ children }) {
  return (
    <LanguageProvider extraNamespaces={ADMIN_NAMESPACES}>
      {children}
    </LanguageProvider>
  );
}
