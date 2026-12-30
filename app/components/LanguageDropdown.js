"use client";

import { useState, useRef, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Globe, ChevronDown, Check } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";

const LOCALE_HOME_PATHS = new Set(["/", "/si", "/ta"]);

export default function LanguageDropdown({ compact = false, align = "right" }) {
  const { lang, setLanguage, languages } = useLanguage();
  const pathname = usePathname();
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  const currentLang = languages.find((l) => l.code === lang) || languages[0];

  // Close when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("touchstart", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
    };
  }, [isOpen]);

  // Handle escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  const handleSelect = (code) => {
    setLanguage(code);
    setIsOpen(false);
    if (LOCALE_HOME_PATHS.has(pathname)) {
      const targetPath = code === "en" ? "/" : `/${code}`;
      if (targetPath !== pathname) {
        router.push(targetPath);
      }
    }
  };

  return (
    <div
      ref={dropdownRef}
      style={{ position: "relative", display: "inline-block" }}
      className="lang-dropdown-wrapper"
    >
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={`Select language. Current language: ${currentLang.label}`}
        id="language-select-btn"
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: compact ? "6px" : "8px",
          background: "rgba(11, 28, 20, 0.65)",
          border: "1px solid var(--border-gold)",
          color: "var(--color-text-main)",
          padding: compact ? "0.45rem 0.75rem" : "0.55rem 0.95rem",
          borderRadius: "9999px",
          fontSize: compact ? "0.78rem" : "0.82rem",
          fontWeight: 600,
          cursor: "pointer",
          backdropFilter: "blur(10px)",
          transition: "all 0.3s ease",
        }}
      >
        <Globe size={compact ? 14 : 15} style={{ color: "var(--color-gold)", flexShrink: 0 }} />
        <span style={{ letterSpacing: "0.02em" }}>
          {compact ? currentLang.code.toUpperCase() : currentLang.nativeName}
        </span>
        <ChevronDown
          size={12}
          style={{
            color: "var(--color-gold)",
            opacity: 0.8,
            transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
            transition: "transform 0.25s ease",
          }}
        />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.96 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            role="listbox"
            aria-label="Language options"
            style={{
              position: "absolute",
              top: "calc(100% + 8px)",
              [align === "right" ? "right" : "left"]: 0,
              zIndex: 100,
              minWidth: "175px",
              background: "rgba(6, 17, 12, 0.96)",
              border: "1px solid var(--border-gold)",
              borderRadius: "14px",
              padding: "6px",
              boxShadow: "0 18px 40px rgba(0,0,0,0.7), 0 0 20px rgba(226, 185, 112, 0.15)",
              backdropFilter: "blur(20px)",
              display: "flex",
              flexDirection: "column",
              gap: "2px",
            }}
          >
            {languages.map((item) => {
              const isSelected = item.code === lang;
              return (
                <button
                  key={item.code}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => handleSelect(item.code)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "8px 12px",
                    borderRadius: "10px",
                    border: "none",
                    background: isSelected ? "rgba(226, 185, 112, 0.14)" : "transparent",
                    color: isSelected ? "var(--color-gold)" : "#ffffff",
                    fontSize: "0.85rem",
                    fontWeight: isSelected ? 700 : 500,
                    cursor: "pointer",
                    textAlign: "left",
                    transition: "all 0.2s ease",
                  }}
                  onMouseEnter={(e) => {
                    if (!isSelected) e.currentTarget.style.background = "rgba(255, 255, 255, 0.06)";
                  }}
                  onMouseLeave={(e) => {
                    if (!isSelected) e.currentTarget.style.background = "transparent";
                  }}
                >
                  <span style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <span style={{ fontSize: "1rem" }}>{item.flag}</span>
                    <span>{item.nativeName}</span>
                    {item.nativeName !== item.label && (
                      <span style={{ fontSize: "0.72rem", color: "var(--color-text-muted)" }}>
                        ({item.label})
                      </span>
                    )}
                  </span>
                  {isSelected && <Check size={14} style={{ color: "var(--color-gold)", marginLeft: "8px" }} />}
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
