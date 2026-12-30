"use client";

import { useState, useEffect, useMemo, useRef, useDeferredValue } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { AnimatePresence } from "framer-motion";

const RevenueDashboard = dynamic(() => import("./_components/RevenueDashboard"), { ssr: false });
import LanguageDropdown from "../components/LanguageDropdown";
import { useLanguage } from "../context/LanguageContext";
import { applyDiscountPercentage, parseDiscountFromNote, formatDiscountNote } from "../utils/discounts";
import {
  classifyTodayOperations,
  matchesOperationFilter,
  resolveMonetaryAmount,
  addDaysToIsoDate,
  getLocalIsoDate,
  isActiveBooking,
  isCancelledStatus,
} from "../utils/adminOperations";
import TodayOpsStrip from "./_components/TodayOpsStrip";
import AdminShell from "./_components/AdminShell";
import LoginScreen from "./_components/LoginScreen";
import ToastStack from "./_components/ToastStack";
import { calculateAdditionalAdultsNightlyPrice, calculateRoomNightlyPrice, resolvePricingMatrix } from "../utils/pricing";
import { censorBookingForVisitor } from "../utils/visitorCensor";
import {
  CABANA_NAMES,
  ALL_CABANA_IDS,
  getCabanaType,
  getCabanaMaxCapacity,
  checkAdminRoomOccupancy,
  syncAdminRoomsConfig,
  isoDate,
} from "./_lib/cabanas";
import {
  parseBookingDetails,
  getStayDatesArray,
  buildPendingInquiryNoteText as buildPendingInquiryNote,
  formatBookingCabanaLines,
  formatPhoneForWhatsApp,
  buildConfirmationNoteText as buildConfirmationNote,
  buildGuideMessageText,
  buildGoogleReviewRequestText,
  getEffectiveBookingStatus,
} from "./_lib/guestMessages";
import {
  isWebPushSupported,
  getExistingPushSubscription,
  subscribeAdminDeviceToPush,
  unsubscribeAdminDeviceFromPush,
  showForegroundAdminNotification,
} from "./_lib/pushClient";
import "./admin.css";
import { ShieldCheck, Bell, Eye } from "lucide-react";

const CommandPalette = dynamic(() => import("./_components/CommandPalette"), { ssr: false });
const UrbanEatsPanel = dynamic(() => import("./_components/UrbanEatsPanel"), { ssr: false });
const CommandCenter = dynamic(() => import("./_components/CommandCenter"), { ssr: false });
const TapeChart = dynamic(() => import("./_components/TapeChart"), { ssr: false });
const AlertsTab = dynamic(() => import("./_components/AlertsTab"), { ssr: false });
const BookingsTab = dynamic(() => import("./_components/BookingsTab"), { ssr: false });
const BulkTab = dynamic(() => import("./_components/BulkTab"), { ssr: false });
const SettingsTab = dynamic(() => import("./_components/SettingsTab"), { ssr: false });
const ConfirmNotificationModal = dynamic(() => import("./_components/ConfirmNotificationModal"), { ssr: false });
const ConfirmationNoteModal = dynamic(() => import("./_components/ConfirmationNoteModal"), { ssr: false });
const EditStayModal = dynamic(() => import("./_components/EditStayModal"), { ssr: false });
const GuestGuideModal = dynamic(() => import("./_components/GuestGuideModal"), { ssr: false });
const InquiryNoteModal = dynamic(() => import("./_components/InquiryNoteModal"), { ssr: false });
const GoogleReviewModal = dynamic(() => import("./_components/GoogleReviewModal"), { ssr: false });
const ManualBookingModal = dynamic(() => import("./_components/ManualBookingModal"), { ssr: false });
const ConfirmDialogModal = dynamic(() => import("./_components/ConfirmDialogModal"), { ssr: false });
const DeleteNotificationModal = dynamic(() => import("./_components/DeleteNotificationModal"), { ssr: false });
const VoucherModal = dynamic(() => import("./_components/VoucherModal"), { ssr: false });
const RateCalculatorModal = dynamic(() => import("./_components/RateCalculatorModal"), { ssr: false });


export default function AdminPage() {
  const { t } = useLanguage();
  const [username, setUsername] = useState("");
  const [passcode, setPasscode] = useState("");
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authError, setAuthError] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [currentUser, setCurrentUser] = useState(null); // { username: string, role: "full" | "viewer", label: string }
  const [activeTab, setActiveTab] = useState("urban_eats"); // "urban_eats" | "command" | "matrix" | "bookings" | "alerts" | "dashboard" | "bulk" | "settings"
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [notifErrorMsg, setNotifErrorMsg] = useState("");

  // Allowed Device Security State
  const [clientDeviceId, setClientDeviceId] = useState("");
  const [clientDeviceName, setClientDeviceName] = useState("");
  const [unregisteredModal, setUnregisteredModal] = useState(false);
  const [deviceRegisterPass, setDeviceRegisterPass] = useState("");
  const [registeringDevice, setRegisteringDevice] = useState(false);
  const [authorizedDevicesList, setAuthorizedDevicesList] = useState([]);
  const [loadingDevices, setLoadingDevices] = useState(false);
  const [showAddDeviceModal, setShowAddDeviceModal] = useState(false);
  const [newDevId, setNewDevId] = useState("");
  const [newDevName, setNewDevName] = useState("");
  const [newDevUser, setNewDevUser] = useState("admin");
  const [addingDevice, setAddingDevice] = useState(false);

  // Unified Availability & Bookings State
  const [blockedDates, setBlockedDates] = useState([]);
  const [bookedData, setBookedData] = useState({});
  const [adminBlocks, setAdminBlocks] = useState({});
  const [bookings, setBookings] = useState([]);

  // Room Control State
  const [selectedDate, setSelectedDate] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [blockReason, setBlockReason] = useState("");
  const [mode, setMode] = useState("range"); // "range" or "single"
  const [selectedRooms, setSelectedRooms] = useState([1, 2, 3, 4, 5, 6]);
  const [loading, setLoading] = useState(false);
  const [pendingMatrixCells, setPendingMatrixCells] = useState({});
  const [statusMsg, setStatusMsg] = useState("");
  const [toasts, setToasts] = useState([]);
  const [confirmDialog, setConfirmDialog] = useState(null);

  const addToast = (message, type = "info") => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  };

  const askConfirm = (title, message, confirmLabel = "Confirm", danger = false) =>
    new Promise((resolve) => {
      setConfirmDialog({ title, message, confirmLabel, danger, resolve });
    });

  // Notification & Confirmation State (Synced with Cloud Store)
  const [notifications, setNotifications] = useState([]);
  const [loadingNotifs, setLoadingNotifs] = useState(false);
  const [pendingDeleteNotification, setPendingDeleteNotification] = useState(null);
  const [isDeletingNotif, setIsDeletingNotif] = useState(false);
  const [notifSuccessMsg, setNotifSuccessMsg] = useState("");
  const [pendingConfirmNotification, setPendingConfirmNotification] = useState(null);
  const [isConfirmingBooking, setIsConfirmingBooking] = useState(false);
  const [confirmedNotifIds, setConfirmedNotifIds] = useState([]);
  const [isSendingTestNotif, setIsSendingTestNotif] = useState(false);
  const [testNotifResult, setTestNotifResult] = useState(null);

  // Structured Bookings Filter & Search State
  const [bookingSearch, setBookingSearch] = useState("");
  const [bookingOpFilter, setBookingOpFilter] = useState("all");
  const quickSearchInputRef = useRef(null);
  const [statusFilter, setStatusFilter] = useState("all"); // "all" | "pending" | "confirmed" | "completed" | "cancelled"
  const [selectedBookingIds, setSelectedBookingIds] = useState([]);
  const [isBulkUpdating, setIsBulkUpdating] = useState(false);
  const [sortBy, setSortBy] = useState("checkin_desc"); // checkin_desc | checkin_asc | created_desc | price_desc | price_asc | name_asc
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [bookingsLoadError, setBookingsLoadError] = useState("");

  // Unread notification tracking (persisted per device)
  const [seenNotifIds, setSeenNotifIds] = useState([]);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const seenLoadedRef = useRef(false);
  const syncEpochRef = useRef(0);
  const deletedBookingIdsRef = useRef(new Set());

  // Manual Walk-in / Phone Booking Creator Modal State
  const [showManualModal, setShowManualModal] = useState(false);
  const [manualGuestName, setManualGuestName] = useState("");
  const [manualPhone, setManualPhone] = useState("");
  const [manualEmail, setManualEmail] = useState("");
  const [manualNic, setManualNic] = useState("");
  const [manualCheckIn, setManualCheckIn] = useState(() => isoDate(new Date()));
  const [manualCheckOut, setManualCheckOut] = useState(() => isoDate(new Date(Date.now() + 86400000)));
  const [manualActiveCalendarField, setManualActiveCalendarField] = useState("checkIn");
  const [manualDateWarning, setManualDateWarning] = useState("");
  const [manualRooms, setManualRooms] = useState([1]);
  const [manualRoomsConfig, setManualRoomsConfig] = useState(() => syncAdminRoomsConfig([1]));
  const [manualAdditionalAdults, setManualAdditionalAdults] = useState(0);
  const [manualPax, setManualPax] = useState(2);
  const [manualMealPlan, setManualMealPlan] = useState("BB");
  const [manualExtra, setManualExtra] = useState("Normal");
  const [manualPrice, setManualPrice] = useState(24000);
  const [manualDiscountType, setManualDiscountType] = useState("none"); // "none" | "friends" | "custom"
  const [manualDiscountVal, setManualDiscountVal] = useState(15); // default 15% for friends discount
  const [manualStatus, setManualStatus] = useState("confirmed"); // "pending" | "confirmed" | "cancelled"

  // Pending Inquiry Note Modal State (for Pending reservations & Walk-In direct send)
  const [inquiryModalBooking, setInquiryModalBooking] = useState(null);
  const [inquiryPhone, setInquiryPhone] = useState("");
  const [inquiryEmail, setInquiryEmail] = useState("");
  const [inquiryNoteText, setInquiryNoteText] = useState("");
  const [inquiryIsSending, setInquiryIsSending] = useState(false);
  const [inquiryFeedback, setInquiryFeedback] = useState(null);
  const [copiedInquiry, setCopiedInquiry] = useState(false);

  // Google Maps Review Request Modal State (for completed stays, full admin only)
  const [reviewModalBooking, setReviewModalBooking] = useState(null);
  const [reviewPhone, setReviewPhone] = useState("");
  const [reviewEmail, setReviewEmail] = useState("");
  const [reviewMessageText, setReviewMessageText] = useState("");
  const [reviewIsSending, setReviewIsSending] = useState(false);
  const [reviewFeedback, setReviewFeedback] = useState(null);
  const [copiedReview, setCopiedReview] = useState(false);

  // Vercel Global Config Website Settings State
  const [websiteSettings, setWebsiteSettings] = useState(null);
  const [loadingSettings, setLoadingSettings] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsFeedback, setSettingsFeedback] = useState("");
  const settingsLoadedOnceRef = useRef(false);
  const [manualNotes, setManualNotes] = useState("");
  const [manualSaving, setManualSaving] = useState(false);
  const [manualError, setManualError] = useState("");
  const [showRateCalcModal, setShowRateCalcModal] = useState(false);

  // Interactive 14-Day Matrix Start Date

  // Printable Voucher Modal State
  const [voucherBooking, setVoucherBooking] = useState(null);

  // Payment Confirmation Note Modal State
  const [confirmationModalBooking, setConfirmationModalBooking] = useState(null);
  const [confirmationRooms, setConfirmationRooms] = useState([1]);
  const [confirmationPhone, setConfirmationPhone] = useState("");
  const [confirmationEmail, setConfirmationEmail] = useState("");
  const [confirmationPaymentStatus, setConfirmationPaymentStatus] = useState("Advance Deposit Received (50%)");
  const [confirmationAmount, setConfirmationAmount] = useState("");
  const [confirmationShowAdvanceBalance, setConfirmationShowAdvanceBalance] = useState(false);
  const [confirmationAdvanceAmount, setConfirmationAdvanceAmount] = useState("");
  const [confirmationIncludeBbq, setConfirmationIncludeBbq] = useState(false);
  const [confirmationBbqPrice, setConfirmationBbqPrice] = useState(0);
  const [confirmationNoteText, setConfirmationNoteText] = useState("");
  const [confirmationIsSending, setConfirmationIsSending] = useState(false);
  const [confirmationFeedback, setConfirmationFeedback] = useState(null);
  const [copiedNote, setCopiedNote] = useState(false);

  // Guest Stay & Activities Guide Modal State
  const [guideModalBooking, setGuideModalBooking] = useState(null);
  const [guideTemplateType, setGuideTemplateType] = useState("pre_stay_2_weeks");
  const [guideGuestName, setGuideGuestName] = useState("");
  const [guidePhone, setGuidePhone] = useState("");
  const [guideEmail, setGuideEmail] = useState("");
  const [guideSubject, setGuideSubject] = useState("");
  const [guideMessageText, setGuideMessageText] = useState("");
  const [guideIsSending, setGuideIsSending] = useState(false);
  const [guideFeedback, setGuideFeedback] = useState(null);
  const [copiedGuideText, setCopiedGuideText] = useState(false);

  // Inline / Quick Cabana Assignment State (per booking card & confirm alert modal)
  const [assigningBookingId, setAssigningBookingId] = useState(null);
  const [assigningRoomsDraft, setAssigningRoomsDraft] = useState([1]);
  const [assigningRoomMode, setAssigningRoomMode] = useState("change"); // "change" | "add"
  const [assigningSwapSource, setAssigningSwapSource] = useState(null);
  const [isSavingRoomAssignment, setIsSavingRoomAssignment] = useState(false);
  const [confirmAlertRoomsDraft, setConfirmAlertRoomsDraft] = useState([1]);

  // Modify Stay Dates & Number of Pax Modal State
  const [editStayModalBooking, setEditStayModalBooking] = useState(null);
  const [editStayGuestName, setEditStayGuestName] = useState("");
  const [editStayPhone, setEditStayPhone] = useState("");
  const [editStayEmail, setEditStayEmail] = useState("");
  const [editStayNic, setEditStayNic] = useState("");
  const [editStayExtraOption, setEditStayExtraOption] = useState("None");
  const [editStayCheckIn, setEditStayCheckIn] = useState("");
  const [editStayCheckOut, setEditStayCheckOut] = useState("");
  const [editStayPax, setEditStayPax] = useState(2);
  const [editStayPrice, setEditStayPrice] = useState(0);
  const [editStayDiscountType, setEditStayDiscountType] = useState("none"); // none | friends | complimentary | custom
  const [editStayDiscountVal, setEditStayDiscountVal] = useState(0);
  const [editStayNotes, setEditStayNotes] = useState("");
  const applyEditStayDiscount = (base) =>
    applyDiscountPercentage(base, editStayDiscountType, editStayDiscountVal);
  const [editStayMealPlan, setEditStayMealPlan] = useState("BB");
  const [editStayRooms, setEditStayRooms] = useState([1]);
  const [editStayRoomsConfig, setEditStayRoomsConfig] = useState([]);
  const [editStayRoomMode, setEditStayRoomMode] = useState("change"); // "change" | "add"
  const [editStaySwapSource, setEditStaySwapSource] = useState(null);
  const [editStayIsSaving, setEditStayIsSaving] = useState(false);
  const [editStayError, setEditStayError] = useState("");
  const [editStayForce, setEditStayForce] = useState(false);

  // Helper to calculate standard tariff for any stay parameters (including per-cabana children 6-11 supplements & free infants 0-5)
  const calculateBookingTariff = (
    checkIn,
    checkOut,
    roomsList = [1],
    pax = 2,
    mealPlan = "BB",
    extra = "Normal",
    explicitRoomsConfig = null,
    additionalAdults = 0
  ) => {
    if (!checkIn || !checkOut || checkOut <= checkIn) return 0;
    const [y1, m1, d1] = checkIn.split("-").map(Number);
    const [y2, m2, d2] = checkOut.split("-").map(Number);
    const nights = Math.max(1, Math.round((new Date(y2, m2 - 1, d2) - new Date(y1, m1 - 1, d1)) / 86400000));

    const customPricing = websiteSettings?.pricing || null;
    const extraAdultsNightly = calculateAdditionalAdultsNightlyPrice({
      additionalAdults,
      mealPlan,
      extraOption: extra,
      pricingSettings: customPricing,
    }).totalPerNight;

    if (Array.isArray(explicitRoomsConfig) && explicitRoomsConfig.length > 0) {
      let perNightTotal = 0;
      explicitRoomsConfig.forEach((rm) => {
        const rType = rm.type || getCabanaType(rm.cabanaId);
        const { roomTotal } = calculateRoomNightlyPrice({
          roomType: rType,
          adults: Math.max(1, Number(rm.adults) || 2),
          kids611: Math.max(0, Number(rm.children6to11) || 0),
          mealPlan,
          extraOption: extra,
          pricingSettings: customPricing,
          ignoreRoomMinimum: true,
        });
        perNightTotal += roomTotal;
      });
      return (perNightTotal + extraAdultsNightly) * nights;
    }

    const rList = Array.isArray(roomsList) && roomsList.length > 0 ? roomsList : [1];
    const roomsCount = Math.max(1, rList.length);
    let remainingPax = Math.max(roomsCount, Number(pax) || 2);
    let perNightTotal = 0;

    rList.forEach((cabanaId, idx) => {
      const rType = cabanaId === 6 ? "Family" : cabanaId === 5 ? "Quadruple" : "Triple";
      const maxCap = rType === "Family" ? 6 : rType === "Quadruple" ? 4 : 3;
      const roomsLeft = roomsCount - idx;
      const avgPax = Math.ceil(remainingPax / roomsLeft);
      const roomPax = Math.min(maxCap, Math.max(1, avgPax));
      remainingPax = Math.max(0, remainingPax - roomPax);

      const { roomTotal } = calculateRoomNightlyPrice({
        roomType: rType,
        adults: roomPax,
        kids611: 0,
        mealPlan,
        extraOption: extra,
        pricingSettings: customPricing,
        ignoreRoomMinimum: true,
      });
      perNightTotal += roomTotal;
    });

    return (perNightTotal + extraAdultsNightly) * nights;
  };

  // Auto-calculate standard tariff whenever walk-in parameters change
  useEffect(() => {
    const baseTotal = calculateBookingTariff(
      manualCheckIn,
      manualCheckOut,
      manualRooms,
      manualPax,
      manualMealPlan,
      manualExtra,
      manualRoomsConfig,
      manualAdditionalAdults
    );
    if (baseTotal <= 0) return;
    const discountPct = manualDiscountType !== "none" ? Number(manualDiscountVal) || 0 : 0;
    const finalCalculated = Math.max(0, Math.round(baseTotal * (1 - discountPct / 100)));
    setManualPrice(finalCalculated);
  }, [manualCheckIn, manualCheckOut, manualRooms, manualPax, manualMealPlan, manualExtra, manualRoomsConfig, manualAdditionalAdults, manualDiscountType, manualDiscountVal, websiteSettings]);

  const getActivePass = () => passcode || "";

  const isFullAdmin = currentUser?.role === "full";
  const isVisitor = currentUser?.role === "visitor";
  const [visitorAccounts, setVisitorAccounts] = useState([]);
  const [loadingVisitors, setLoadingVisitors] = useState(false);
  const [creatingVisitor, setCreatingVisitor] = useState(false);
  const [pushSupported, setPushSupported] = useState(false);
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const knownNotifIdsRef = useRef(null);
  const [reviewsSyncInfo, setReviewsSyncInfo] = useState(null);
  const [syncingReviews, setSyncingReviews] = useState(false);

  const fetchSettings = async (overridePass = null) => {
    setLoadingSettings(true);
    try {
      const activePass = overridePass || getActivePass();
      const headers = activePass ? { "x-admin-passcode": activePass } : {};
      const [res, revRes] = await Promise.all([
        fetch(`/api/settings?t=${Date.now()}`, { cache: "no-store", headers }),
        fetch(`/api/reviews?t=${Date.now()}`, { cache: "no-store" }).catch(() => null),
      ]);
      const data = await res.json();
      if (data?.success && data.settings) {
        setWebsiteSettings(data.settings);
      }
      if (revRes && revRes.ok) {
        const revData = await revRes.json().catch(() => null);
        if (revData?.success && revData.reviews) {
          setReviewsSyncInfo(revData.reviews);
        }
      }
    } catch (e) {
      console.warn("Failed to load website settings:", e);
    } finally {
      setLoadingSettings(false);
    }
  };

  const handleSyncReviewsNow = async () => {
    if (!isFullAdmin || syncingReviews) return;
    setSyncingReviews(true);
    try {
      const res = await fetch("/api/reviews/refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passcode: getActivePass() }),
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        addToast(
          data.updated
            ? `Synced ${data.count} 5-star Google reviews for ${data.syncedMonth}.`
            : `Reviews checked (${data.warning || "no newer changes"}).`,
          data.updated ? "success" : "info"
        );
        const revRes = await fetch(`/api/reviews?t=${Date.now()}`, { cache: "no-store" });
        const revData = await revRes.json().catch(() => null);
        if (revData?.success && revData.reviews) {
          setReviewsSyncInfo(revData.reviews);
        }
      } else {
        addToast(data?.error || "Failed to refresh Google reviews.", "error");
      }
    } catch {
      addToast("Network error while refreshing Google reviews.", "error");
    } finally {
      setSyncingReviews(false);
    }
  };

  const handleSaveSettings = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!isFullAdmin) return;
    setSavingSettings(true);
    setSettingsFeedback("");
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          passcode: getActivePass(),
          settings: websiteSettings,
        }),
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        setSettingsFeedback("Saved to Vercel Global Config successfully!");
        setWebsiteSettings(data.settings);
      } else {
        setSettingsFeedback(`Error: ${data?.error || "Failed to save settings."}`);
      }
    } catch (err) {
      setSettingsFeedback("Network error saving to Vercel Global Config.");
    } finally {
      setSavingSettings(false);
      setTimeout(() => setSettingsFeedback(""), 5000);
    }
  };

  const fetchDatesAndBookings = async (overridePass = null, forceBookings = false) => {
    const reqEpoch = syncEpochRef.current;
    try {
      const activePass = overridePass || getActivePass();
      const shouldFetchBookings = Boolean(activePass || isAuthenticated || forceBookings);

      if (shouldFetchBookings) {
        const bookRes = await fetch(`/api/book?t=${Date.now()}`, {
          cache: "no-store",
          headers: activePass ? { "x-admin-passcode": activePass } : {},
        });
        if (syncEpochRef.current !== reqEpoch) return;

        const bookData = await bookRes.json().catch(() => null);
        if (!bookRes.ok || !bookData?.success) {
          const msg = `Could not load bookings (HTTP ${bookRes.status}): ${bookData?.error || "Unknown error"}`;
          console.warn(msg);
          setBookingsLoadError(msg);
        } else if (syncEpochRef.current === reqEpoch) {
          setBookingsLoadError("");
          if (bookData.blockedDates) setBlockedDates(bookData.blockedDates);
          if (bookData.bookedData) setBookedData(bookData.bookedData);
          if (bookData.adminBlocks) setAdminBlocks(bookData.adminBlocks);
          if (Array.isArray(bookData.bookings)) {
            setBookings(
              bookData.bookings.filter((b) => b && !deletedBookingIdsRef.current.has(b.id))
            );
          }
          if (Array.isArray(bookData.confirmedNotifications)) {
            setConfirmedNotifIds(bookData.confirmedNotifications);
          }
        }
      } else {
        const availRes = await fetch(`/api/blocked-dates?t=${Date.now()}`, {
          cache: "no-store",
          headers: { Pragma: "no-cache", "Cache-Control": "no-cache" },
        });
        if (syncEpochRef.current !== reqEpoch) return;
        const availData = await availRes.json().catch(() => null);
        if (availData && syncEpochRef.current === reqEpoch) {
          if (availData.blockedDates) setBlockedDates(availData.blockedDates);
          if (availData.bookedData) setBookedData(availData.bookedData);
          if (availData.adminBlocks) setAdminBlocks(availData.adminBlocks);
        }
      }

      if (!settingsLoadedOnceRef.current) {
        settingsLoadedOnceRef.current = true;
        fetchSettings(activePass);
      }
    } catch (e) {
      console.error("Failed to load booking status:", e);
    }
  };

  const fetchNotifications = async () => {
    if (currentUser?.role === "visitor") return;
    const reqEpoch = syncEpochRef.current;
    setLoadingNotifs(true);
    try {
      const res = await fetch(`/api/notifications?t=${Date.now()}`, {
        cache: "no-store",
        headers: { "x-admin-passcode": getActivePass() },
      });
      const data = await res.json();
      if (syncEpochRef.current !== reqEpoch) return;

      if (data?.notifications) {
        const filtered = data.notifications.filter(
          (n) => !n.bookingId || !deletedBookingIdsRef.current.has(n.bookingId)
        );
        if (knownNotifIdsRef.current === null) {
          knownNotifIdsRef.current = new Set(filtered.map((n) => n.id));
        } else {
          const fresh = filtered.filter((n) => n?.id && !knownNotifIdsRef.current.has(n.id));
          filtered.forEach((n) => {
            if (n?.id) knownNotifIdsRef.current.add(n.id);
          });
          if (fresh.length > 0 && !pushSubscribed) {
            const top = fresh[0];
            showForegroundAdminNotification(
              top.title || "🌿 Your Property Alert",
              top.message || "New booking alert received.",
              `fg_${top.id}`
            );
          }
        }
        setNotifications(filtered);
      }
      setLastSyncedAt(new Date());
      if (Array.isArray(data?.confirmedNotifications)) {
        if (data?.source === "neon_database") {
          setConfirmedNotifIds((prev) =>
            Array.from(new Set([...(prev || []), ...data.confirmedNotifications]))
          );
        } else {
          setConfirmedNotifIds(data.confirmedNotifications);
        }
      }
      // Never wipe bookings from the neon_database notifications fast-path (which omits bookings)
      if (data?.source !== "neon_database" && Array.isArray(data?.bookings)) {
        setBookings(
          data.bookings.filter((b) => b && !deletedBookingIdsRef.current.has(b.id))
        );
      }
    } catch (e) {
      console.error("Failed to load notifications:", e);
    } finally {
      setLoadingNotifs(false);
    }
  };

  const [deviceActionBusyId, setDeviceActionBusyId] = useState(null);
  const [deviceActionFeedback, setDeviceActionFeedback] = useState({});

  const handleDeviceRequestAction = async (notif, decision) => {
    if (!notif || deviceActionBusyId) return;
    const msg = String(notif.message || "");
    const idMatch = msg.match(/Device ID:\s*([^\n\r]+)/i);
    const nameMatch = msg.match(/Device Name:\s*([^\n\r]+)/i);
    const extractedId = (idMatch?.[1] || String(notif.id || "").replace(/^devreq_/, "")).trim();
    const extractedName = (nameMatch?.[1] || "Unregistered Device").trim();

    if (!extractedId) {
      setDeviceActionFeedback((prev) => ({
        ...prev,
        [notif.id]: { ok: false, text: "Could not read Device ID from this alert." },
      }));
      return;
    }

    setDeviceActionBusyId(notif.id);
    setDeviceActionFeedback((prev) => ({
      ...prev,
      [notif.id]: { ok: true, text: "Processing..." },
    }));

    try {
      const payload =
        decision === "block"
          ? {
              action: "block_device",
              deviceId: extractedId,
              deviceName: extractedName,
              passcode: getActivePass(),
            }
          : {
              action: "authorize_new",
              deviceId: extractedId,
              deviceName: extractedName,
              username:
                decision === "allow_visitor"
                  ? notif.actions?.[0]?.requestedUsername || "visitor"
                  : decision === "allow_viewer"
                  ? "viewer"
                  : "admin",
              role:
                decision === "allow_visitor"
                  ? "visitor"
                  : decision === "allow_viewer"
                  ? "viewer"
                  : "full",
              passcode: getActivePass(),
            };

      const res = await fetch("/api/admin-auth", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-admin-passcode": getActivePass(),
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data?.success) {
        setDeviceActionFeedback((prev) => ({
          ...prev,
          [notif.id]: { ok: false, text: data?.error || `Action failed (HTTP ${res.status})` },
        }));
        return;
      }

      const summaryText =
        decision === "block"
          ? `Blocked device ${extractedName} (${extractedId}).`
          : decision === "allow_visitor"
            ? `Allowed ${extractedName} as Visitor (Censored View).`
            : decision === "allow_viewer"
              ? `Allowed ${extractedName} as Viewer (viewer).`
              : `Allowed ${extractedName} as Full Admin (admin).`;

      setDeviceActionFeedback((prev) => ({
        ...prev,
        [notif.id]: { ok: true, text: summaryText },
      }));

      // Dismiss the resolved notification in backend & remove from local list after a brief confirmation moment
      await fetch(`/api/notifications?id=${encodeURIComponent(notif.id)}`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          "x-admin-passcode": getActivePass(),
        },
        body: JSON.stringify({ id: notif.id, passcode: getActivePass() }),
      }).catch(() => {});

      window.setTimeout(() => {
        setNotifications((prev) => prev.filter((item) => item.id !== notif.id));
      }, 1200);
    } catch (err) {
      setDeviceActionFeedback((prev) => ({
        ...prev,
        [notif.id]: { ok: false, text: err?.message || "Network error while updating device." },
      }));
    } finally {
      setDeviceActionBusyId(null);
    }
  };

  const handleToggleDevicePush = async () => {
    if (pushBusy || isVisitor) return;
    setPushBusy(true);
    setTestNotifResult(null);
    try {
      if (pushSubscribed) {
        await unsubscribeAdminDeviceFromPush({
          passcode: getActivePass(),
          deviceId: clientDeviceId,
        });
        setPushSubscribed(false);
        setTestNotifResult({
          ok: true,
          msg: "Phone/browser push alerts disabled on this device.",
        });
      } else {
        await subscribeAdminDeviceToPush({
          passcode: getActivePass(),
          deviceId: clientDeviceId,
        });
        setPushSubscribed(true);
        setTestNotifResult({
          ok: true,
          msg: "✓ Phone/browser push alerts enabled! You will receive instant alerts even in the background.",
        });
      }
    } catch (err) {
      setTestNotifResult({
        ok: false,
        msg: err?.message || "Could not update push notification settings on this device.",
      });
    } finally {
      setPushBusy(false);
      setTimeout(() => setTestNotifResult(null), 7000);
    }
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    const supported = isWebPushSupported();
    setPushSupported(supported);
    if (!supported || !isAuthenticated || isVisitor) return;

    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
    getExistingPushSubscription().then((sub) => {
      const hasSub = Boolean(sub);
      setPushSubscribed(hasSub);
      if (hasSub && sub) {
        // Re-sync existing subscription with server so role/device stays fresh
        fetch("/api/notifications/push", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(getActivePass() ? { "x-admin-passcode": getActivePass() } : {}),
          },
          body: JSON.stringify({
            subscription: sub.toJSON ? sub.toJSON() : sub,
            deviceId: clientDeviceId,
            passcode: getActivePass(),
          }),
        }).catch(() => {});
      }
    });
  }, [isAuthenticated, isVisitor, clientDeviceId]);

  const sendTestAndroidNotification = async () => {
    setIsSendingTestNotif(true);
    setTestNotifResult(null);
    try {
      const res = await fetch("/api/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          passcode: getActivePass(),
          title: "🌿 Your Property - Admin Test Alert",
          message: `Test push notification dispatched at ${new Date().toLocaleTimeString()}. Phone notifications are active!`,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        const channels = [];
        if (data.webPushDelivered > 0) channels.push(`${data.webPushDelivered} Web Push device(s)`);
        if (data.ntfyDelivered) channels.push("ntfy topic");
        if (data.apkQueued) channels.push("Android APK & Live Feed");
        setTestNotifResult({
          ok: true,
          msg:
            channels.length > 0
              ? `✓ Test alert dispatched to ${channels.join(" + ")}! Check your phone.`
              : "✓ Test alert dispatched!",
        });
        fetchNotifications();
      } else {
        setTestNotifResult({ ok: false, msg: data.error || "Failed to dispatch test notification." });
      }
    } catch (err) {
      setTestNotifResult({ ok: false, msg: "Network error sending test alert." });
    } finally {
      setIsSendingTestNotif(false);
      setTimeout(() => setTestNotifResult(null), 6000);
    }
  };

  // Initialize persistent device identity & restore session
  useEffect(() => {
    fetchDatesAndBookings();
    if (typeof window !== "undefined") {
      // 1. Device identity
      let dId = localStorage.getItem("prr_device_id");
      if (!dId) {
        dId = `dev_${Math.random().toString(36).substring(2, 10)}_${Date.now().toString(36)}`;
        localStorage.setItem("prr_device_id", dId);
      }
      setClientDeviceId(dId);

      // Guess friendly device name
      let dName = localStorage.getItem("prr_device_name");
      if (!dName) {
        const ua = navigator.userAgent;
        let os = "Device";
        if (ua.includes("Macintosh")) os = "Mac";
        else if (ua.includes("iPhone")) os = "iPhone";
        else if (ua.includes("iPad")) os = "iPad";
        else if (ua.includes("Android")) os = "Android";
        else if (ua.includes("Windows")) os = "Windows PC";
        else if (ua.includes("Linux")) os = "Linux PC";
        dName = `${os} (${navigator.platform || "Web"})`;
        localStorage.setItem("prr_device_name", dName);
      }
      setClientDeviceName(dName);

      // 2. Saved session verification with backend device check (via HttpOnly cookie)
      localStorage.removeItem("prr_admin_passcode");
      const savedUserStr = localStorage.getItem("prr_admin_user");
      if (savedUserStr) {
        try {
          const parsed = JSON.parse(savedUserStr);
          if (parsed && parsed.username && dId) {
            // Verify with backend that this device is still approved (cookie sent automatically)
            fetch("/api/admin-auth", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                username: parsed.username,
                deviceId: dId,
                deviceName: dName,
              }),
            })
              .then((res) => res.json())
              .then((data) => {
                if (data && data.success && data.user) {
                  const restoredToken = data.token || "";
                  if (restoredToken) setPasscode(restoredToken);
                  setCurrentUser(data.user);
                  setUsername(parsed.username || "");
                  setIsAuthenticated(true);
                  fetchDatesAndBookings(restoredToken || null, true);
                  fetchSettings(restoredToken || null);
                  fetchNotifications();
                  if (data.user.role === "full") {
                    fetchAuthorizedDevices(restoredToken || null, true);
                  }
                } else {
                  // Device revoked or unapproved: clear session
                  localStorage.removeItem("prr_admin_user");
                  setIsAuthenticated(false);
                  if (data && data.unregisteredDevice) {
                    setUnregisteredModal(true);
                    setAuthError(data.error || "Device not approved.");
                  }
                }
              })
              .catch(() => {
                // If offline / network error, do not permit unauthorized entry
                localStorage.removeItem("prr_admin_user");
                setIsAuthenticated(false);
              });
          }
        } catch {
          localStorage.removeItem("prr_admin_user");
        }
      }
    }
  }, []);

  // Periodic background sync every 15s while authenticated (paused when tab hidden)
  useEffect(() => {
    if (!isAuthenticated) return;
    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      fetchDatesAndBookings();
    }, 15000);
    return () => clearInterval(timer);
  }, [isAuthenticated]);

  // Real-time notification polling (every 20s, paused while tab hidden; instant refresh on tab focus)
  useEffect(() => {
    if (!isAuthenticated) return;
    const tick = () => {
      if (typeof document !== "undefined" && document.hidden) return;
      fetchNotifications();
    };
    const timer = setInterval(tick, 20000);
    const onVisible = () => {
      if (!document.hidden) {
        fetchNotifications();
        fetchDatesAndBookings();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [isAuthenticated]);

  // Periodic active device verification (every 30s, paused when hidden): logs out if device was disabled or role changed
  useEffect(() => {
    if (!isAuthenticated || !clientDeviceId) return;

    const verifyDeviceStillAllowed = async () => {
      if (typeof document !== "undefined" && document.hidden) return;
      try {
        const savedPass = getActivePass();
        const savedUser = currentUser?.username || username || "admin";

        const res = await fetch("/api/admin-auth", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username: savedUser,
            ...(savedPass ? { password: savedPass } : {}),
            deviceId: clientDeviceId,
            deviceName: clientDeviceName,
          }),
        });
        if (res.status === 429) return;
        const data = await res.json().catch(() => null);

        if (res.status === 403 || res.status === 401 || (data && (!data.success || data.unregisteredDevice || data.deviceRoleRestricted))) {
          // Device access was revoked, disabled, or role changed (e.g. from Admin to Viewer): log out immediately!
          handleLogout();
          setAuthError(data?.error || "Your device permissions or account role were changed by the resort owner. You have been logged out.");
          if (data?.unregisteredDevice) {
            setUnregisteredModal(true);
          }
        }
      } catch {
        // Silent catch on network blip
      }
    };

    const interval = setInterval(verifyDeviceStillAllowed, 30000);
    return () => clearInterval(interval);
  }, [isAuthenticated, clientDeviceId, clientDeviceName, currentUser, username, passcode]);

  // Load seen notification IDs from localStorage
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = localStorage.getItem("prr_admin_seen_notifs");
      if (raw) setSeenNotifIds(JSON.parse(raw));
    } catch {}
    seenLoadedRef.current = true;
  }, []);

  useEffect(() => {
    if (!seenLoadedRef.current || typeof window === "undefined") return;
    localStorage.setItem("prr_admin_seen_notifs", JSON.stringify(seenNotifIds.slice(-500)));
  }, [seenNotifIds]);

  const markNotifSeen = (id) =>
    setSeenNotifIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  const markAllNotifsSeen = () =>
    setSeenNotifIds((prev) => Array.from(new Set([...prev, ...notifications.map((n) => n.id)])));

  // Reset to first page whenever filters change
  useEffect(() => {
    setPage(1);
  }, [bookingSearch, statusFilter, sortBy, dateFrom, dateTo, pageSize]);

  const handleLogin = async (e, isRegistering = false) => {
    if (e && e.preventDefault) e.preventDefault();
    setAuthError("");
    const cleanUser = username.trim();
    const cleanPass = passcode.trim();

    if (!cleanUser || !cleanPass) {
      setAuthError("Please provide both username and password.");
      return;
    }

    setAuthLoading(true);
    try {
      const res = await fetch("/api/admin-auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: cleanUser,
          password: cleanPass,
          deviceId: clientDeviceId,
          deviceName: clientDeviceName,
          registerDevice: isRegistering,
          registrationPasscode: isRegistering ? deviceRegisterPass.trim() : undefined,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success && data.user) {
        const sessionToken = data.token || cleanPass;
        if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
        setCurrentUser(data.user);
        setPasscode(sessionToken);
        setIsAuthenticated(true);
        setAuthError("");
        setUnregisteredModal(false);
        setDeviceRegisterPass("");
        if (typeof window !== "undefined") {
          localStorage.setItem("prr_admin_user", JSON.stringify(data.user));
          localStorage.removeItem("prr_admin_passcode");
        }
        fetchDatesAndBookings(sessionToken, true);
        fetchSettings(sessionToken);
        fetchNotifications();
        if (data.user.role === "full") {
          fetchAuthorizedDevices(sessionToken, true);
        }
      } else if (res.status === 403 && data?.unregisteredDevice) {
        setUnregisteredModal(true);
        setAuthError(data.error || "Device not registered for Manager access.");
      } else {
        setAuthError(data.error || "Unauthorized: Invalid username or password.");
      }
    } catch {
      setAuthError("Network error while verifying credentials.");
    } finally {
      setAuthLoading(false);
      setRegisteringDevice(false);
    }
  };

  // Fetch authorized devices list for Manager in Website Config tab
  async function fetchAuthorizedDevices(pass = null, force = false) {
    const activePass = pass || getActivePass();
    if (!activePass && !isAuthenticated && !force) return;
    setLoadingDevices(true);
    try {
      const res = await fetch(`/api/admin-auth?t=${Date.now()}`, {
        headers: activePass ? { "x-admin-passcode": activePass } : {},
      });
      const data = await res.json();
      if (res.ok && data.success && Array.isArray(data.devices)) {
        setAuthorizedDevicesList(data.devices);
      }
    } catch (e) {
      console.warn("Failed to fetch devices:", e);
    } finally {
      setLoadingDevices(false);
    }
  }

  // Toggle authorization (allow / block) for a registered device
  const handleToggleDeviceActive = async (dId, currentStatus) => {
    const activePass = getActivePass();
    const nextStatus = !currentStatus;
    try {
      const res = await fetch("/api/admin-auth", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          passcode: activePass,
          action: "toggle_active",
          deviceId: dId,
          isActive: nextStatus,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setAuthorizedDevicesList((prev) =>
          prev.map((d) => (d.device_id === dId ? { ...d, is_active: nextStatus } : d))
        );
        setNotifSuccessMsg(nextStatus ? "✓ Device approved and enabled for login." : "⚠️ Device access disabled.");
        setTimeout(() => setNotifSuccessMsg(""), 5000);
      } else {
        addToast(data.error || "Failed to update device status.", "error");
      }
    } catch {
      addToast("Failed to update device status.", "error");
    }
  };

  // Switch which account (Admin vs Viewer vs Visitor) a registered device is permitted to use
  const handleUpdateDeviceRole = async (dId, nextRoleOrUser) => {
    const activePass = getActivePass();
    const isVisitorRole = nextRoleOrUser === "visitor";
    const isViewer = !isVisitorRole && (nextRoleOrUser === "viewer" || nextRoleOrUser === "viewer");
    const targetRole = isVisitorRole ? "visitor" : isViewer ? "viewer" : "full";
    const targetUser = isVisitorRole ? "visitor" : isViewer ? "viewer" : "admin";
    try {
      const res = await fetch("/api/admin-auth", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          passcode: activePass,
          action: "update_role",
          deviceId: dId,
          role: targetRole,
          username: targetUser,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setAuthorizedDevicesList((prev) =>
          prev.map((d) =>
            d.device_id === dId ? { ...d, role: targetRole, username: targetUser } : d
          )
        );
        setNotifSuccessMsg(
          `✓ Device account updated to ${
            isVisitorRole
              ? "Visitor (Censored View)"
              : isViewer
              ? "Viewer (viewer • View Only)"
              : "Admin (admin • Full Access)"
          }.`
        );
        setTimeout(() => setNotifSuccessMsg(""), 5000);

        if (dId === clientDeviceId && targetRole !== "full" && currentUser?.role === "full") {
          handleLogout();
          setAuthError(`This device account role was changed to ${targetRole}. Please log in with that account.`);
        }
      } else {
        addToast(data.error || "Failed to update device account role.", "error");
      }
    } catch {
      addToast("Failed to update device account role.", "error");
    }
  };

  // Pre-approve a new device manually by Fingerprint / ID
  const handleAuthorizeNewDevice = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!newDevId.trim()) {
      addToast("Please enter the Device Fingerprint / ID.", "error");
      return;
    }
    const activePass = getActivePass();
    setAddingDevice(true);
    try {
      const targetRole =
        newDevUser === "visitor" ? "visitor" : newDevUser === "viewer" ? "viewer" : "full";
      const res = await fetch("/api/admin-auth", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          passcode: activePass,
          action: "authorize_new",
          deviceId: newDevId.trim(),
          deviceName: newDevName.trim() || "Approved Admin Device",
          username: newDevUser || "admin",
          role: targetRole,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success && data.device) {
        setAuthorizedDevicesList((prev) => [data.device, ...prev.filter((d) => d.device_id !== data.device.device_id)]);
        setNewDevId("");
        setNewDevName("");
        setShowAddDeviceModal(false);
        setNotifSuccessMsg("✓ New device approved successfully! It can now sign into the admin portal.");
        setTimeout(() => setNotifSuccessMsg(""), 6000);
      } else {
        addToast(data.error || "Failed to authorize device.", "error");
      }
    } catch {
      addToast("Network error while authorizing device.", "error");
    } finally {
      setAddingDevice(false);
    }
  };

  const fetchVisitorAccounts = async (overridePass = null) => {
    const activePass = overridePass || getActivePass();
    if (!activePass || currentUser?.role !== "full") return;
    setLoadingVisitors(true);
    try {
      const res = await fetch("/api/admin-auth", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passcode: activePass, action: "list_visitors" }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && Array.isArray(data.visitors)) {
        setVisitorAccounts(data.visitors);
      }
    } catch (err) {
      console.warn("Failed to load visitor accounts:", err);
    } finally {
      setLoadingVisitors(false);
    }
  };

  const handleCreateVisitorAccount = async ({ username: vUser, password: vPass, expiresInMinutes }) => {
    const activePass = getActivePass();
    setCreatingVisitor(true);
    try {
      const res = await fetch("/api/admin-auth", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          passcode: activePass,
          action: "create_visitor",
          visitorUsername: vUser,
          visitorPassword: vPass,
          expiresInMinutes,
          createdBy: currentUser?.username || "admin",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.visitor) {
        setVisitorAccounts((prev) => [data.visitor, ...prev.filter((v) => v.username !== data.visitor.username)]);
        addToast(`Created temporary visitor "${data.visitor.username}"`, "success");
        return { ok: true, visitor: data.visitor };
      }
      addToast(data.error || "Failed to create visitor account.", "error");
      return { ok: false, error: data.error };
    } catch {
      addToast("Network error while creating visitor account.", "error");
      return { ok: false, error: "Network error" };
    } finally {
      setCreatingVisitor(false);
    }
  };

  const handleRevokeVisitorAccount = async (visitorId) => {
    const activePass = getActivePass();
    try {
      const res = await fetch("/api/admin-auth", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          passcode: activePass,
          action: "revoke_visitor",
          visitorId,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setVisitorAccounts((prev) =>
          prev.map((v) => (v.id === visitorId ? { ...v, isRevoked: true } : v))
        );
        addToast("Temporary visitor account revoked.", "success");
      } else {
        addToast(data.error || "Failed to revoke visitor account.", "error");
      }
    } catch {
      addToast("Network error while revoking visitor account.", "error");
    }
  };

  // Revoke an authorized device
  const handleRevokeDevice = async (dId) => {
    const okRevoke = await askConfirm(
      "Revoke Device Access?",
      "Are you sure you want to permanently revoke this device? It will be blocked and logged out.",
      "Revoke Device",
      true
    );
    if (!okRevoke) return;
    const activePass = getActivePass();
    try {
      const res = await fetch("/api/admin-auth", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          passcode: activePass,
          deviceId: dId,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setAuthorizedDevicesList((prev) => prev.filter((d) => d.device_id !== dId));
        setNotifSuccessMsg("✓ Device permanently revoked. If active, it will be logged out immediately.");
        setTimeout(() => setNotifSuccessMsg(""), 5000);
        if (dId === clientDeviceId) {
          handleLogout();
        }
      } else {
        addToast(data.error || "Failed to revoke device.", "error");
      }
    } catch (e) {
      addToast("Failed to revoke device.", "error");
    }
  };

  function handleLogout() {
    setIsAuthenticated(false);
    setPasscode("");
    setUsername("");
    setCurrentUser(null);
    if (typeof window !== "undefined") {
      localStorage.removeItem("prr_admin_user");
      localStorage.removeItem("prr_admin_passcode");
    }
    fetch("/api/admin-auth/logout", { method: "POST" }).catch(() => {});
  }

  const toggleRoomSelection = (roomId) => {
    setSelectedRooms((prev) => {
      if (prev.includes(roomId)) {
        if (prev.length === 1) return prev;
        return prev.filter((id) => id !== roomId);
      } else {
        return [...prev, roomId].sort((a, b) => a - b);
      }
    });
  };

  const selectAllRooms = () => setSelectedRooms([...ALL_CABANA_IDS]);

  const handleToggleDate = async (dateStr, action, specificRooms = null, cellKey = null) => {
    const activePass = getActivePass();
    const roomsToApply = specificRooms || selectedRooms;

    if (cellKey) {
      setPendingMatrixCells((prev) => ({ ...prev, [cellKey]: true }));
    } else {
      setLoading(true);
    }
    setStatusMsg("");
    try {
      const res = await fetch("/api/blocked-dates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: dateStr,
          action,
          passcode: activePass,
          rooms: roomsToApply,
          reason: blockReason || undefined,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setBlockedDates(data.blockedDates || []);
        setBookedData(data.bookedData || {});
        if (data.adminBlocks) setAdminBlocks(data.adminBlocks);
        if (Array.isArray(data.bookings)) setBookings(data.bookings);
        setStatusMsg(
          `✓ Successfully ${action === "block" ? "marked as booked" : "reopened"}: ${dateStr} for ${
            roomsToApply.length === 6 ? "all 6 rooms (Fully Booked)" : `Room(s) ${roomsToApply.join(", ")}`
          }`
        );
        if (!specificRooms) setSelectedDate("");
      } else {
        setStatusMsg(`⚠️ Error: ${data.error || "Failed to update date."}`);
      }
    } catch (err) {
      setStatusMsg("⚠️ Network error while updating date.");
    } finally {
      if (cellKey) {
        setPendingMatrixCells((prev) => {
          const next = { ...prev };
          delete next[cellKey];
          return next;
        });
      } else {
        setLoading(false);
      }
    }
  };

  const handleToggleRange = async (action) => {
    const activePass = getActivePass();
    if (!startDate || !endDate) {
      setStatusMsg("⚠️ Please select both Start Date and End Date.");
      return;
    }
    if (endDate < startDate) {
      setStatusMsg("⚠️ End date cannot be before Start date.");
      return;
    }

    setLoading(true);
    setStatusMsg("");
    try {
      const res = await fetch("/api/blocked-dates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startDate,
          endDate,
          action,
          passcode: activePass,
          rooms: selectedRooms,
          reason: blockReason || undefined,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setBlockedDates(data.blockedDates || []);
        setBookedData(data.bookedData || {});
        if (data.adminBlocks) setAdminBlocks(data.adminBlocks);
        if (Array.isArray(data.bookings)) setBookings(data.bookings);
        setStatusMsg(
          `✓ Successfully ${action === "block" ? "marked as booked" : "reopened"} range ${startDate} to ${endDate} for ${
            selectedRooms.length === 6 ? "all 6 rooms (Fully Booked)" : `Room(s) ${selectedRooms.join(", ")}`
          } (${data.affectedDates?.length || 0} dates).`
        );
        setStartDate("");
        setEndDate("");
        setBlockReason("");
      } else {
        setStatusMsg(`⚠️ Error: ${data.error || "Failed to update date range."}`);
      }
    } catch (err) {
      setStatusMsg("⚠️ Network error while updating date range.");
    } finally {
      setLoading(false);
    }
  };

  // Toggle a single room on a single date directly from the 14-day interactive matrix
  const handleMatrixCellClick = async (dateStr, roomId) => {
    const cellKey = `${dateStr}:${roomId}`;
    if (pendingMatrixCells[cellKey]) return;
    const isCurrentlyBooked = (bookedData[dateStr] || []).includes(roomId);
    const nextAction = isCurrentlyBooked ? "unblock" : "block";
    if (nextAction === "unblock") {
      const affectedBooking = (bookings || []).find(
        (b) =>
          b.status !== "cancelled" &&
          (b.allocatedRooms || []).map(Number).includes(roomId) &&
          (b.stay?.stayDates || []).includes(dateStr)
      );
      if (affectedBooking) {
        const guest = affectedBooking.guest?.fullName || affectedBooking.id;
        const ok = await askConfirm(
          "Unblock Reserved Cabana?",
          `Room ${roomId} on ${dateStr} is reserved by ${guest} (${affectedBooking.id}). Unblock this night anyway?`,
          "Unblock Night",
          true
        );
        if (!ok) return;
      }
    }
    await handleToggleDate(dateStr, nextAction, [roomId], cellKey);
  };

  // Perform permanent deletion of notification after modal confirmation
  const confirmDeleteNotification = async () => {
    if (!pendingDeleteNotification) return;
    const activePass = getActivePass();

    setIsDeletingNotif(true);
    try {
      const res = await fetch("/api/notifications", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: pendingDeleteNotification.id,
          passcode: activePass,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setNotifications((prev) => prev.filter((n) => n.id !== pendingDeleteNotification.id));
        setNotifSuccessMsg(`✓ Notification "${pendingDeleteNotification.title || "Booking Alert"}" deleted.`);
        setTimeout(() => setNotifSuccessMsg(""), 5000);
      } else {
        addToast(data.error || "Failed to delete notification.", "error");
      }
    } catch (err) {
      addToast("Network error while deleting notification.", "error");
    } finally {
      setIsDeletingNotif(false);
      setPendingDeleteNotification(null);
    }
  };



  // Confirm booking from notification & sync with Cloud Store (/api/book PATCH)
  const handleConfirmBookingAction = async (targetRooms = ALL_CABANA_IDS) => {
    if (!pendingConfirmNotification) return;

    const parsed = parseBookingDetails(pendingConfirmNotification.message);
    if (!parsed || !parsed.checkIn || !parsed.checkOut) {
      addToast("Could not detect stay dates from this notification message. Please block dates manually using the Date Range selector below.", "error");
      setPendingConfirmNotification(null);
      return;
    }

    const activePass = getActivePass();
    setIsConfirmingBooking(true);
    try {
      const res = await fetch("/api/book", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId: parsed.ref,
          notifId: pendingConfirmNotification.id,
          status: "confirmed",
          rooms: targetRooms,
          lockAllRooms: targetRooms.length === 6,
          checkIn: parsed.checkIn,
          checkOut: parsed.checkOut,
          guestName: parsed.guestName,
          phone: parsed.phone,
          totalPrice: (() => {
            const ex = parsed.ref ? reservationByIdMap.get(String(parsed.ref).toLowerCase()) : null;
            return ex && ex.pricing && ex.pricing.totalPrice != null ? Number(ex.pricing.totalPrice) : parsed.totalPrice;
          })(),
          passcode: activePass,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        if (data.blockedDates) setBlockedDates(data.blockedDates);
        if (data.bookedData) setBookedData(data.bookedData);
        if (data.bookings) setBookings(data.bookings);
        if (data.confirmedNotifications) setConfirmedNotifIds(data.confirmedNotifications);

        const isFull6 = targetRooms.length === 6;
        setNotifSuccessMsg(
          `✓ Confirmed & Synced to Cloud! Reservation ${parsed.ref || ""} (${parsed.checkIn} to ${parsed.checkOut}) is locked for ${
            isFull6 ? "all 6 rooms (Marked Fully Booked)" : `Rooms ${targetRooms.join(", ")}`
          }.`
        );
        setTimeout(() => setNotifSuccessMsg(""), 8000);
      } else {
        addToast(data.error || "Failed to confirm booking.", "error");
      }
    } catch (err) {
      addToast("Network error while confirming booking.", "error");
    } finally {
      setIsConfirmingBooking(false);
      setPendingConfirmNotification(null);
    }
  };

  // Update structured booking status (Confirm, Complete, Cancel)
  const handleBookingStatusChange = async (booking, newStatus, lockAll = false) => {
    const activePass = getActivePass();
    try {
      const isoDateRe = /^\d{4}-\d{2}-\d{2}$/;
      const validCheckIn = isoDateRe.test(String(booking.stay?.checkIn || "")) ? booking.stay.checkIn : undefined;
      const validCheckOut = isoDateRe.test(String(booking.stay?.checkOut || "")) ? booking.stay.checkOut : undefined;
      const res = await fetch("/api/book", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId: booking.id,
          notifId: booking.notifId,
          status: newStatus,
          rooms: lockAll ? ALL_CABANA_IDS : booking.allocatedRooms,
          lockAllRooms: lockAll,
          checkIn: validCheckIn,
          checkOut: validCheckOut,
          guestName: booking.guest?.fullName,
          phone: booking.guest?.phone,
          totalPrice: booking.pricing?.totalPrice,
          passcode: activePass,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        if (data.bookings) setBookings(data.bookings);
        if (data.bookedData) setBookedData(data.bookedData);
        if (data.blockedDates) setBlockedDates(data.blockedDates);
        if (data.confirmedNotifications) {
          setConfirmedNotifIds(data.confirmedNotifications);
        } else if (booking.notifId) {
          if (newStatus === "cancelled") {
            setConfirmedNotifIds((prev) => prev.filter((id) => id !== booking.notifId && id !== booking.id));
          } else if (newStatus === "confirmed") {
            setConfirmedNotifIds((prev) => Array.from(new Set([...prev, booking.notifId])));
          }
        }
        setNotifSuccessMsg(`✓ Booking ${booking.id} updated to "${newStatus.toUpperCase()}".`);
        setTimeout(() => setNotifSuccessMsg(""), 5000);
        addToast(`Booking ${booking.id} updated to ${newStatus.toUpperCase()}.`, "success");
      } else {
        addToast(data?.error || `Failed to update booking ${booking.id} (${res.status}).`, "error");
      }
    } catch (e) {
      console.error("Failed to update booking status:", e);
      addToast("Network error while updating booking status.", "error");
    }
  };

  // Bulk update status for multiple selected bookings
  const handleBulkStatusChange = async (targetStatus, explicitIds = null) => {
    const idsToUpdate = explicitIds || selectedBookingIds;
    if (!idsToUpdate || idsToUpdate.length === 0) return;
    const count = idsToUpdate.length;
    const okBulk = await askConfirm(
      "Bulk Status Update",
      `Switch ${count} selected reservation(s) to "${targetStatus.toUpperCase()}"?`,
      `Switch ${count} Booking(s)`,
      targetStatus === "cancelled"
    );
    if (!okBulk) return;

    const activePass = getActivePass();
    setIsBulkUpdating(true);
    try {
      const res = await fetch("/api/book", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingIds: idsToUpdate,
          status: targetStatus,
          passcode: activePass,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        if (data.bookings) setBookings(data.bookings);
        if (data.bookedData) setBookedData(data.bookedData);
        if (data.blockedDates) setBlockedDates(data.blockedDates);
        if (data.confirmedNotifications) setConfirmedNotifIds(data.confirmedNotifications);
        setSelectedBookingIds([]);
        setNotifSuccessMsg(`✓ Successfully switched ${count} booking(s) to "${targetStatus.toUpperCase()}".`);
        setTimeout(() => setNotifSuccessMsg(""), 5000);
      } else {
        addToast(data.error || "Failed to update selected bookings.", "error");
      }
    } catch (e) {
      console.error("Failed bulk status change:", e);
      addToast("Network error updating bookings.", "error");
    } finally {
      setIsBulkUpdating(false);
    }
  };

  // Delete a structured booking record
  const handleDeleteBookingRecord = async (bookingId) => {
    const okDel = await askConfirm(
      "Delete Booking Record?",
      `Delete booking ${bookingId} and free its reserved rooms? This cannot be undone.`,
      "Delete Booking",
      true
    );
    if (!okDel) return;
    const activePass = getActivePass();
    syncEpochRef.current += 1;
    deletedBookingIdsRef.current.add(bookingId);
    try {
      const res = await fetch("/api/book", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId,
          releaseDates: true,
          passcode: activePass,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        syncEpochRef.current += 1;
        if (data.bookings) {
          setBookings(data.bookings.filter((b) => b && !deletedBookingIdsRef.current.has(b.id)));
        }
        if (data.bookedData) setBookedData(data.bookedData);
        if (data.blockedDates) setBlockedDates(data.blockedDates);
        if (data.confirmedNotifications) setConfirmedNotifIds(data.confirmedNotifications);
        setNotifications((prev) =>
          prev.filter((n) => {
            const parsedRef = parseBookingDetails(n.message)?.ref;
            return (
              n.id !== bookingId &&
              n.bookingId !== bookingId &&
              parsedRef !== bookingId &&
              n.id !== `book_notif_${bookingId}`
            );
          })
        );
        setNotifSuccessMsg(`✓ Booking ${bookingId} deleted and rooms released.`);
        setTimeout(() => setNotifSuccessMsg(""), 5000);
      } else {
        deletedBookingIdsRef.current.delete(bookingId);
      }
    } catch (e) {
      deletedBookingIdsRef.current.delete(bookingId);
      console.error("Failed to delete booking:", e);
    }
  };


  // Bind pure message builders to the live pricing & Confirmation Modal state
  const buildPendingInquiryNoteText = (booking) =>
    buildPendingInquiryNote(booking, { pricingSettings: websiteSettings?.pricing });
  const buildConfirmationNoteText = (booking, options = {}) =>
    buildConfirmationNote(booking, options, {
      paymentStatus: confirmationPaymentStatus,
      includeBbq: confirmationIncludeBbq,
      bbqPrice: confirmationBbqPrice,
      showAdvanceBalance: confirmationShowAdvanceBalance,
      advanceAmount: confirmationAdvanceAmount,
      pricingSettings: websiteSettings?.pricing,
    });

  // Open the Pending Inquiry Note Modal for any reservation
  const openInquiryNoteModal = (booking) => {
    if (!isFullAdmin || !booking) return;
    setInquiryModalBooking(booking);
    setInquiryPhone(booking.guest?.phone || "");
    setInquiryEmail(booking.guest?.email || "");
    setInquiryNoteText(buildPendingInquiryNoteText(booking));
    setInquiryFeedback(null);
    setCopiedInquiry(false);
  };

  // Dispatch Pending Inquiry Note via WhatsApp and/or Email without changing status from pending
  const handleSendInquiryNote = async (
    channels = { whatsapp: true, email: true },
    explicitBooking = null,
    explicitPhone = null,
    explicitEmail = null,
    explicitText = null
  ) => {
    if (!isFullAdmin) return;
    const targetBooking = explicitBooking || inquiryModalBooking;
    if (!targetBooking) return;
    const activePass = getActivePass();
    const targetPhone = explicitPhone !== null ? explicitPhone : inquiryPhone;
    const targetEmail = explicitEmail !== null ? explicitEmail : inquiryEmail;
    const targetText = explicitText !== null ? explicitText : inquiryNoteText;

    if (!explicitBooking) {
      setInquiryIsSending(true);
      setInquiryFeedback(null);
    }

    const formattedPhone = formatPhoneForWhatsApp(targetPhone);
    const waUrl = formattedPhone
      ? `https://wa.me/${formattedPhone}?text=${encodeURIComponent(targetText)}`
      : null;

    if (channels.whatsapp && waUrl) {
      window.open(waUrl, "_blank");
    }

    let emailSentResult = false;
    let emailErrorResult = null;
    const subjectLine = `🌿 Booking Inquiry & Provisional Hold [${targetBooking.id}] - Your Property`;

    if (channels.email && targetEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail.trim())) {
      try {
        const res = await fetch("/api/send-guest-guide", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            passcode: activePass,
            bookingId: targetBooking.id,
            guestName: targetBooking.guest?.fullName || "Valued Guest",
            phone: targetPhone,
            email: targetEmail.trim(),
            messageSubject: subjectLine,
            messageText: targetText,
            templateType: "pending_inquiry_note",
          }),
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data?.success) {
          emailSentResult = Boolean(data.emailSent);
          emailErrorResult = data.emailError || null;
        } else {
          emailErrorResult = data?.emailError || data?.error || "Email dispatch failed";
        }
      } catch (err) {
        emailErrorResult = err?.message || "Network error sending email";
      }
    }

    if (!explicitBooking) {
      setInquiryIsSending(false);
      const emailMsg =
        channels.email && targetEmail
          ? emailSentResult
            ? `✓ Inquiry email delivered to ${targetEmail}.`
            : emailErrorResult
            ? `⚠️ Email notice: ${emailErrorResult}`
            : `ℹ️ Email logged for ${targetEmail}.`
          : null;

      setInquiryFeedback({
        message: [
          channels.whatsapp && waUrl ? "WhatsApp inquiry chat opened." : null,
          emailMsg,
        ]
          .filter(Boolean)
          .join(" ") || "Inquiry note ready.",
        waUrl,
        mailtoUrl: targetEmail
          ? `mailto:${targetEmail}?subject=${encodeURIComponent(subjectLine)}&body=${encodeURIComponent(targetText)}`
          : null,
      });
    }

    return { waUrl, emailSent: emailSentResult, emailError: emailErrorResult };
  };

  // Open Google Maps Review Request Modal (Full Admin only, for completed stays)
  const openGoogleReviewModal = (booking) => {
    if (!isFullAdmin || !booking) return;
    setReviewModalBooking(booking);
    setReviewPhone(booking.guest?.phone || "");
    setReviewEmail(booking.guest?.email || "");
    setReviewMessageText(buildGoogleReviewRequestText(booking));
    setReviewFeedback(null);
    setCopiedReview(false);
  };

  // Dispatch Google Maps Review Request via WhatsApp and/or Email
  const handleSendReviewRequest = async (channels = { whatsapp: true, email: true }) => {
    if (!isFullAdmin || !reviewModalBooking) return;
    const activePass = getActivePass();
    const targetPhone = reviewPhone;
    const targetEmail = reviewEmail;
    const targetText = reviewMessageText;

    setReviewIsSending(true);
    setReviewFeedback(null);

    const formattedPhone = formatPhoneForWhatsApp(targetPhone);
    const waUrl = formattedPhone
      ? `https://wa.me/${formattedPhone}?text=${encodeURIComponent(targetText)}`
      : null;

    if (channels.whatsapp && waUrl) {
      window.open(waUrl, "_blank");
    }

    let emailSentResult = false;
    let emailErrorResult = null;
    const subjectLine = `⭐ Thank You for Staying at Your Property — Share a Google Maps Review`;

    if (channels.email && targetEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail.trim())) {
      try {
        const res = await fetch("/api/send-guest-guide", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            passcode: activePass,
            bookingId: reviewModalBooking.id,
            guestName: reviewModalBooking.guest?.fullName || "Valued Guest",
            phone: targetPhone,
            email: targetEmail.trim(),
            messageSubject: subjectLine,
            messageText: targetText,
            templateType: "google_review_request",
          }),
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data?.success) {
          emailSentResult = Boolean(data.emailSent);
          emailErrorResult = data.emailError || null;
        } else {
          emailErrorResult = data?.emailError || data?.error || "Email dispatch failed";
        }
      } catch (err) {
        emailErrorResult = err?.message || "Network error sending email";
      }
    }

    setReviewIsSending(false);
    const emailMsg =
      channels.email && targetEmail
        ? emailSentResult
          ? `✓ Review request email delivered to ${targetEmail}.`
          : emailErrorResult
          ? `⚠️ Email notice: ${emailErrorResult}`
          : `ℹ️ Email logged for ${targetEmail}.`
        : null;

    setReviewFeedback({
      message:
        [
          channels.whatsapp && waUrl ? "WhatsApp review chat opened." : null,
          emailMsg,
        ]
          .filter(Boolean)
          .join(" ") || "Review request ready.",
      waUrl,
      mailtoUrl: targetEmail
        ? `mailto:${targetEmail}?subject=${encodeURIComponent(subjectLine)}&body=${encodeURIComponent(targetText)}`
        : null,
    });
  };

  // Handle Manual Walk-In / Phone Reservation Submit (with optional direct Inquiry Note dispatch when Pending)
  const handleCreateManualBooking = async (e, dispatchChannels = null) => {
    if (e && e.preventDefault) e.preventDefault();
    setManualError("");
    if (!manualGuestName.trim() || !manualPhone.trim()) {
      setManualError("Guest full name and phone number are required.");
      return;
    }
    if (!manualCheckIn || !manualCheckOut || manualCheckOut <= manualCheckIn) {
      setManualError("Check-out date must be after check-in date.");
      return;
    }
    if (manualRooms.length === 0) {
      setManualError("Please select at least 1 cabana.");
      return;
    }
    const activeManualConfig = syncAdminRoomsConfig(manualRooms, manualRoomsConfig);
    for (let i = 0; i < activeManualConfig.length; i++) {
      const rm = activeManualConfig[i];
      const occ = checkAdminRoomOccupancy(rm);
      if (!occ.valid) {
        setManualError(`Cabana ${rm.cabanaId}: ${occ.reason}`);
        return;
      }
    }
    const safeAdditionalAdults = Math.min(30, Math.max(0, Math.floor(Number(manualAdditionalAdults) || 0)));
    const computedRoomPax = activeManualConfig.reduce(
      (sum, rm) => sum + (Number(rm.adults) || 0) + (Number(rm.children6to11) || 0) + (Number(rm.childrenUnder5) || 0),
      0
    );
    if (computedRoomPax < 1 || computedRoomPax > 22) {
      setManualError("Total cabana guests must be between 1 and 22 across the resort.");
      return;
    }
    const computedManualPax = computedRoomPax + safeAdditionalAdults;

    // Combine special requests with active discount tag (if any)
    const finalRequests = formatDiscountNote(manualDiscountType, manualDiscountVal, manualNotes);

    setManualSaving(true);
    try {
      const activePass = getActivePass();
      const res = await fetch("/api/book", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-passcode": activePass,
        },
        body: JSON.stringify({
          fullName: manualGuestName.trim(),
          phone: manualPhone.trim(),
          email: manualEmail.trim(),
          nicOrPassport: manualNic.trim(),
          checkIn: manualCheckIn,
          checkOut: manualCheckOut,
          totalPax: computedManualPax,
          roomCount: manualRooms.length,
          assignedRooms: manualRooms,
          roomsConfig: activeManualConfig,
          additionalAdults: safeAdditionalAdults,
          mealPlan: manualMealPlan,
          extraOption: manualExtra,
          specialRequests: finalRequests,
          totalPrice: Number(manualPrice) || 0,
          source: "admin_manual",
          initialStatus: manualStatus,
          passcode: activePass,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        if (data.bookedData) setBookedData(data.bookedData);
        if (data.blockedDates) setBlockedDates(data.blockedDates);
        const createdRecord = data.booking || {
          id: data.bookingId,
          status: manualStatus,
          ...(safeAdditionalAdults > 0 ? { additionalAdults: safeAdditionalAdults } : {}),
          guest: {
            fullName: manualGuestName.trim(),
            phone: manualPhone.trim(),
            email: manualEmail.trim(),
            nicOrPassport: manualNic.trim(),
          },
          stay: {
            checkIn: manualCheckIn,
            checkOut: manualCheckOut,
            nights: getStayDatesArray(manualCheckIn, manualCheckOut).length || 1,
            totalPax: computedManualPax,
          },
          allocatedRooms: manualRooms,
          rooms: activeManualConfig,
          package: {
            mealPlan: manualMealPlan,
            extraOption: manualExtra,
            specialRequests: finalRequests,
          },
          pricing: {
            totalPrice: Number(manualPrice) || 0,
            currency: "LKR",
          },
        };

        // If admin requested direct Inquiry Note dispatch (WhatsApp and/or Email) while saving as Pending
        if (dispatchChannels && (dispatchChannels.whatsapp || dispatchChannels.email)) {
          const noteText = buildPendingInquiryNoteText(createdRecord);
          await handleSendInquiryNote(
            dispatchChannels,
            createdRecord,
            manualPhone.trim(),
            manualEmail.trim(),
            noteText
          );
        }

        await fetchDatesAndBookings();
        const savedStatus = manualStatus;
        setShowManualModal(false);
        setManualGuestName("");
        setManualPhone("");
        setManualEmail("");
        setManualNic("");
        setManualRooms([1]);
        setManualRoomsConfig(syncAdminRoomsConfig([1]));
        setManualAdditionalAdults(0);
        setManualPax(2);
        setManualExtra("Normal");
        setManualNotes("");
        setManualDiscountType("none");
        setManualDiscountVal(15);
        setManualStatus("confirmed");
        setManualDateWarning("");
        setNotifSuccessMsg(
          savedStatus === "cancelled"
            ? `✓ Manual reservation ${data.bookingId} recorded as Cancelled.`
            : savedStatus === "pending"
            ? dispatchChannels
              ? `✓ Pending reservation ${data.bookingId} saved & Inquiry Note dispatched (Cabana(s) ${manualRooms.join(", ")} held)!`
              : `✓ Manual reservation ${data.bookingId} created as Pending (Cabana(s) ${manualRooms.join(", ")} held).`
            : `✓ Manual reservation ${data.bookingId} created and Cabana(s) ${manualRooms.join(", ")} locked!`
        );
        setTimeout(() => setNotifSuccessMsg(""), 6000);
      } else {
        setManualError(data.error || "Could not create reservation.");
      }
    } catch (err) {
      setManualError("Network error while creating manual reservation.");
    } finally {
      setManualSaving(false);
    }
  };


  // Check which cabana IDs (1..6) are already occupied by OTHER active bookings or admin blocks on a booking's stay dates
  const getOccupiedRoomsByOtherBookings = (booking, customCheckIn, customCheckOut) => {
    const occupiedMap = new Map(); // roomId -> string label (guest name or "Admin Blocked")
    const ci = customCheckIn || booking?.stay?.checkIn;
    const co = customCheckOut || booking?.stay?.checkOut;
    if (!ci || !co || co <= ci) return occupiedMap;
    const stayDates = getStayDatesArray(ci, co);
    if (stayDates.length === 0) return occupiedMap;

    const stayDateSet = new Set(stayDates);

    // Check other active bookings
    (allReservations || []).forEach((other) => {
      if (!other || other.id === booking?.id || other.status === "cancelled") return;
      const otherDates =
        Array.isArray(other.stay?.stayDates) && other.stay.stayDates.length > 0
          ? other.stay.stayDates
          : getStayDatesArray(other.stay?.checkIn, other.stay?.checkOut);
      const overlaps = otherDates.some((d) => stayDateSet.has(d));
      if (overlaps) {
        (other.allocatedRooms || []).forEach((rId) => {
          occupiedMap.set(Number(rId), other.guest?.fullName || other.id || "Another Guest");
        });
      }
    });

    // Check explicit admin blocks
    stayDates.forEach((d) => {
      const blockedList = adminBlocks?.[d]?.rooms || [];
      blockedList.forEach((rId) => {
        if (!occupiedMap.has(Number(rId))) {
          occupiedMap.set(Number(rId), adminBlocks?.[d]?.reason || "Admin Block");
        }
      });
    });

    return occupiedMap;
  };

  // Save owner's custom cabana assignment for a booking
  const handleSaveBookingRooms = async (booking, newRoomsArray) => {
    if (!booking || !Array.isArray(newRoomsArray) || newRoomsArray.length === 0) {
      addToast("Please select at least 1 cabana to assign to this guest.", "error");
      return;
    }
    const sortedRooms = Array.from(new Set(newRoomsArray.map(Number).filter((r) => r >= 1 && r <= 6))).sort((a, b) => a - b);
    const activePass = getActivePass();
    setIsSavingRoomAssignment(true);
    try {
      const res = await fetch("/api/book", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId: booking.id,
          notifId: booking.notifId,
          status: booking.status === "cancelled" ? "confirmed" : booking.status,
          rooms: sortedRooms,
          lockAllRooms: sortedRooms.length === 6,
          checkIn: booking.stay?.checkIn,
          checkOut: booking.stay?.checkOut,
          guestName: booking.guest?.fullName,
          phone: booking.guest?.phone,
          totalPrice: booking.pricing?.totalPrice,
          passcode: activePass,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        if (data.bookings) setBookings(data.bookings);
        if (data.bookedData) setBookedData(data.bookedData);
        if (data.blockedDates) setBlockedDates(data.blockedDates);
        if (data.confirmedNotifications) setConfirmedNotifIds(data.confirmedNotifications);
        setAssigningBookingId(null);
        setNotifSuccessMsg(
          `✓ Assigned ${booking.guest?.fullName || booking.id} to ${sortedRooms.map((r) => `Cabana ${r}`).join(", ")}!`
        );
        setTimeout(() => setNotifSuccessMsg(""), 6000);
      } else {
        addToast(data.error || "Could not update cabana assignment.", "error");
      }
    } catch (e) {
      console.error("Failed to save cabana assignment:", e);
      addToast("Network error while updating cabana assignment.", "error");
    } finally {
      setIsSavingRoomAssignment(false);
    }
  };

  // Open the Advanced Edit Booking Modal
  const openEditStayModal = (booking) => {
    if (!isFullAdmin || !booking) return;
    setEditStayModalBooking(booking);
    setEditStayGuestName(booking.guest?.fullName || "");
    setEditStayPhone(booking.guest?.phone || "");
    setEditStayEmail(booking.guest?.email || "");
    setEditStayNic(booking.guest?.nic || booking.guest?.nicOrPassport || "");
    setEditStayExtraOption(booking.package?.extraOption === "BBQ" ? "BBQ" : "None");
    const ci = booking.stay?.checkIn || "";
    const co = booking.stay?.checkOut || "";
    setEditStayCheckIn(ci);
    setEditStayCheckOut(co);
    const rList = Array.isArray(booking.allocatedRooms) && booking.allocatedRooms.length > 0
      ? booking.allocatedRooms.map(Number)
      : [1];
    setEditStayRooms(rList);

    const sourceRooms =
      Array.isArray(booking.rooms) && booking.rooms.length > 0
        ? booking.rooms
        : Array.isArray(booking.roomsConfig) && booking.roomsConfig.length > 0
        ? booking.roomsConfig
        : [];
    const syncedConfig = syncAdminRoomsConfig(rList, sourceRooms);

    // If booking had totalPax without detailed room breakdown, align adult count on initial load
    const configSum = syncedConfig.reduce(
      (s, r) => s + (Number(r.adults) || 0) + (Number(r.children6to11) || 0) + (Number(r.childrenUnder5) || 0),
      0
    );
    const storedPax = Number(booking.stay?.totalPax) || configSum || 2;
    if (sourceRooms.length === 0 && storedPax !== configSum) {
      let rem = storedPax;
      syncedConfig.forEach((rm, idx) => {
        const left = syncedConfig.length - idx;
        const maxC = getCabanaMaxCapacity(rm.cabanaId);
        const assigned = Math.min(maxC, Math.max(1, Math.ceil(rem / left)));
        rm.adults = assigned;
        rem = Math.max(0, rem - assigned);
      });
    }

    const totalGuests = syncedConfig.reduce(
      (s, r) => s + (Number(r.adults) || 0) + (Number(r.children6to11) || 0) + (Number(r.childrenUnder5) || 0),
      0
    );
    setEditStayRoomsConfig(syncedConfig);
    setEditStayPax(totalGuests || storedPax);
    setEditStayPrice(Number(booking.pricing?.totalPrice) || 0);
    {
      const parsedDiscount = parseDiscountFromNote(booking.package?.specialRequests);
      setEditStayDiscountType(parsedDiscount.type);
      setEditStayDiscountVal(parsedDiscount.pct);
      setEditStayNotes(parsedDiscount.cleanNote);
    }
    setEditStayMealPlan(booking.package?.mealPlan || "BB");
    setEditStayRoomMode("change");
    setEditStaySwapSource(null);
    setEditStayError("");
    setEditStayForce(false);
  };

  // Save changes to Guest Details, Stay Dates, Pax, Children, and Cabana Allocation via PATCH /api/book
  const handleSaveStayChanges = async (e, forceOverride = false) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!editStayModalBooking) return;
    setEditStayError("");

    if (!editStayCheckIn || !editStayCheckOut) {
      setEditStayError("Please select both Check-In and Check-Out dates.");
      return;
    }
    if (editStayCheckOut <= editStayCheckIn) {
      setEditStayError("Check-out date must be after check-in date.");
      return;
    }
    if (!Array.isArray(editStayRooms) || editStayRooms.length === 0) {
      setEditStayError("Please select at least 1 cabana to allocate.");
      return;
    }
    const sortedRooms = Array.from(new Set(editStayRooms.map(Number).filter((r) => r >= 1 && r <= 6))).sort((a, b) => a - b);
    const activeRoomsConfig = syncAdminRoomsConfig(sortedRooms, editStayRoomsConfig);

    for (let i = 0; i < activeRoomsConfig.length; i++) {
      const rm = activeRoomsConfig[i];
      const occ = checkAdminRoomOccupancy(rm);
      if (!occ.valid) {
        setEditStayError(`Cabana ${rm.cabanaId}: ${occ.reason}`);
        return;
      }
    }

    const paxNum = activeRoomsConfig.reduce(
      (sum, rm) => sum + (Number(rm.adults) || 0) + (Number(rm.children6to11) || 0) + (Number(rm.childrenUnder5) || 0),
      0
    );
    if (paxNum < 1 || paxNum > 22) {
      setEditStayError("Total guests must be between 1 and 22 across the resort.");
      return;
    }

    setEditStayIsSaving(true);
    try {
      const activePass = getActivePass();
      const res = await fetch("/api/book", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId: editStayModalBooking.id,
          notifId: editStayModalBooking.notifId,
          guestName: editStayGuestName.trim() || editStayModalBooking.guest?.fullName || "Guest",
          phone: editStayPhone.trim(),
          email: editStayEmail.trim(),
          nic: editStayNic.trim(),
          checkIn: editStayCheckIn,
          checkOut: editStayCheckOut,
          rooms: sortedRooms,
          roomsConfig: activeRoomsConfig,
          lockAllRooms: sortedRooms.length === 6,
          totalPax: paxNum,
          totalPrice: Math.max(0, Number(editStayPrice) || 0),
          specialRequests: formatDiscountNote(editStayDiscountType, editStayDiscountVal, editStayNotes),
          mealPlan: editStayMealPlan,
          extraOption: editStayExtraOption,
          force: forceOverride || editStayForce,
          passcode: activePass,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        if (data.bookings) setBookings(data.bookings);
        if (data.bookedData) setBookedData(data.bookedData);
        if (data.blockedDates) setBlockedDates(data.blockedDates);
        if (data.confirmedNotifications) setConfirmedNotifIds(data.confirmedNotifications);
        fetchNotifications();
        const savedId = editStayModalBooking.id;
        setEditStayModalBooking(null);
        setNotifSuccessMsg(
          `✓ Updated reservation ${savedId}: ${editStayGuestName.trim() || editStayModalBooking.guest?.fullName || "Guest"} · ${editStayCheckIn} ➔ ${editStayCheckOut} (${paxNum} Guests, ${sortedRooms.map((r) => `Cabana ${r}`).join(", ")})`
        );
        setTimeout(() => setNotifSuccessMsg(""), 6000);
      } else {
        setEditStayError(data.error || "Failed to update reservation.");
        if (res.status === 409) {
          setEditStayForce(true);
        }
      }
    } catch (err) {
      setEditStayError("Network error while updating reservation.");
    } finally {
      setEditStayIsSaving(false);
    }
  };

  // Pre-fill and open the Walk-In modal from Command Center cabana card or Tape Chart empty cell
  const handleStartWalkInPreset = ({ cabanaId = null, checkIn = null, checkOut = null } = {}) => {
    if (!isFullAdmin) return;
    const baseIn = checkIn || getLocalIsoDate();
    const baseOut = checkOut && checkOut > baseIn ? checkOut : addDaysToIsoDate(baseIn, 1);
    setManualCheckIn(baseIn);
    setManualCheckOut(baseOut);
    if (cabanaId && cabanaId >= 1 && cabanaId <= 6) {
      setManualRooms([cabanaId]);
      setManualRoomsConfig(syncAdminRoomsConfig([cabanaId]));
    }
    setShowManualModal(true);
  };





  // Open the Payment Confirmation Note Modal for a booking
  const openConfirmationModal = (booking) => {
    if (!isFullAdmin || !booking) return;
    setConfirmationModalBooking(booking);
    const initRooms =
      Array.isArray(booking.allocatedRooms) && booking.allocatedRooms.length > 0
        ? booking.allocatedRooms.map(Number)
        : [1];
    setConfirmationRooms(initRooms);
    const phone = booking.guest?.phone || "";
    const email = booking.guest?.email || "";
    const initialPrice = Number(booking.pricing?.totalPrice || 0);
    const initialIsBbq = booking.package?.extraOption === "BBQ";
    const existingPayStatus = booking.payment?.status || "Advance Deposit Received (50%)";
    const isExistingAdvance =
      existingPayStatus.toLowerCase().includes("advance") ||
      Number(booking.payment?.balanceDue || 0) > 0;
    const initialAdvance =
      isExistingAdvance && Number(booking.payment?.amount || 0) > 0
        ? Number(booking.payment.amount)
        : Math.round(initialPrice * 0.5);

    // Estimate BBQ price based on meal plan & adults / pax (Rs. 2,000/adult on HB/FB, Rs. 4,000/adult on BB/RO by default)
    const pricingMatrix = resolvePricingMatrix(websiteSettings?.pricing);
    const bookingMealPlan = String(booking.package?.mealPlan || "BB").toUpperCase();
    const isDinnerIncluded = bookingMealPlan === "HB" || bookingMealPlan === "FB";
    const bbqAdultRate = isDinnerIncluded ? pricingMatrix.bbqAdultAddonHbFb : pricingMatrix.bbqAdultAddon;
    const bbqChildRate = isDinnerIncluded ? pricingMatrix.bbqChildAddonHbFb : pricingMatrix.bbqChildAddon;
    let calcBbqPrice = 0;
    const roomSource =
      Array.isArray(booking.rooms) && booking.rooms.length > 0
        ? booking.rooms
        : Array.isArray(booking.roomsConfig) && booking.roomsConfig.length > 0
        ? booking.roomsConfig
        : null;
    if (roomSource) {
      roomSource.forEach((rm) => {
        const adults = Number(rm.adults || 2);
        const kids = Number(rm.children6to11 || 0);
        calcBbqPrice += adults * bbqAdultRate + kids * bbqChildRate;
      });
    } else {
      const pax = Number(booking.stay?.totalPax || 2);
      calcBbqPrice = pax * bbqAdultRate;
    }

    setConfirmationPhone(phone);
    setConfirmationEmail(email);
    setConfirmationAmount(initialPrice ? String(initialPrice) : "0");
    setConfirmationShowAdvanceBalance(isExistingAdvance);
    setConfirmationAdvanceAmount(initialAdvance ? String(initialAdvance) : "0");
    setConfirmationIncludeBbq(initialIsBbq);
    setConfirmationBbqPrice(calcBbqPrice);
    setConfirmationPaymentStatus(existingPayStatus);
    setConfirmationFeedback(null);

    const initialNote = buildConfirmationNoteText(booking, {
      paymentStatus: existingPayStatus,
      amount: initialPrice,
      showAdvanceBalance: isExistingAdvance,
      advanceAmount: initialAdvance,
      includeBbq: initialIsBbq,
      bbqPrice: calcBbqPrice,
      allocatedRooms: initRooms,
    });
    setConfirmationNoteText(initialNote);
  };

  // Dispatch confirmed note via WhatsApp and Email API
  const handleConfirmAndSendNote = async (channels = { whatsapp: true, email: true }) => {
    if (!isFullAdmin || !confirmationModalBooking) return;
    const activePass = getActivePass();
    setConfirmationIsSending(true);
    setConfirmationFeedback(null);

    const formattedPhone = formatPhoneForWhatsApp(confirmationPhone);
    const waUrl = formattedPhone
      ? `https://wa.me/${formattedPhone}?text=${encodeURIComponent(confirmationNoteText)}`
      : null;

    let emailSentResult = false;
    let emailErrorResult = null;

    const totalNum = Math.max(0, Number(confirmationAmount || 0));
    const advanceNum = confirmationShowAdvanceBalance
      ? Math.max(0, Number(confirmationAdvanceAmount || 0))
      : totalNum;
    const balanceNum = confirmationShowAdvanceBalance
      ? Math.max(0, totalNum - advanceNum)
      : 0;

    try {
      const res = await fetch("/api/send-confirmation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          passcode: activePass,
          bookingId: confirmationModalBooking.id,
          guestName: confirmationModalBooking.guest?.fullName,
          phone: confirmationPhone,
          email: channels.email ? confirmationEmail : null,
          noteText: confirmationNoteText,
          amountPaid: advanceNum,
          totalAmount: totalNum,
          balanceDue: balanceNum,
          showAdvanceBalance: confirmationShowAdvanceBalance,
          paymentStatus: confirmationPaymentStatus,
          extraOption: confirmationIncludeBbq ? "BBQ" : "Normal",
          allocatedRooms: confirmationRooms,
        }),
      });

      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        emailSentResult = Boolean(data.emailSent);
        emailErrorResult = data.emailError || null;
        if (data.bookings) setBookings(data.bookings);
        if (data.bookedData) setBookedData(data.bookedData);
        if (data.blockedDates) setBlockedDates(data.blockedDates);
        if (data.confirmedNotifications) setConfirmedNotifIds(data.confirmedNotifications);
      } else if (data?.error || data?.emailError) {
        emailErrorResult = data.emailError || data.error;
      }
    } catch (err) {
      console.warn("Server confirmation dispatch error:", err);
      emailErrorResult = err?.message || "Network error";
    }

    if (channels.whatsapp && waUrl) {
      window.open(waUrl, "_blank");
    }

    setConfirmationIsSending(false);

    let emailStatusText = null;
    if (channels.email && confirmationEmail) {
      if (emailSentResult) {
        emailStatusText = `✓ Confirmation email successfully delivered to ${confirmationEmail} via Gmail.`;
      } else if (emailErrorResult) {
        emailStatusText = `⚠️ Email delivery warning: ${emailErrorResult}`;
      } else {
        emailStatusText = `ℹ️ Email logged for ${confirmationEmail}.`;
      }
    }

    const feedbackMsg = [
      "✓ Payment confirmed & marked in system.",
      channels.whatsapp && waUrl ? "WhatsApp confirmation note dispatched." : null,
      emailStatusText,
    ]
      .filter(Boolean)
      .join(" ");

    setConfirmationFeedback({
      type: "success",
      message: feedbackMsg,
      waUrl,
      mailtoUrl: confirmationEmail
        ? `mailto:${confirmationEmail}?subject=${encodeURIComponent(`Payment & Reservation Confirmed [${confirmationModalBooking.id}] - Your Property`)}&body=${encodeURIComponent(confirmationNoteText)}`
        : null,
    });

    setNotifSuccessMsg(`✓ Confirmation note dispatched for booking ${confirmationModalBooking.id}.`);
    setTimeout(() => setNotifSuccessMsg(""), 6000);
  };

  // Build Google Calendar deep-link URL (opens directly in Google Calendar app / web)
  const buildGoogleCalendarUrl = (booking) => {
    if (!booking) return null;
    const dtStart = String(booking.stay?.checkIn || "").replace(/-/g, "");
    const dtEnd = String(booking.stay?.checkOut || booking.stay?.checkIn || "").replace(/-/g, "");
    if (!dtStart || !dtEnd) return null;

    const roomsList =
      Array.isArray(confirmationRooms) && confirmationRooms.length > 0
        ? confirmationRooms
        : Array.isArray(booking.allocatedRooms) && booking.allocatedRooms.length > 0
        ? booking.allocatedRooms
        : [1];
    const cabanasSummary = roomsList.map((r) => `Cabana ${r}`).join(", ");
    const guestName = booking.guest?.fullName || "Guest";
    const guestPhone = confirmationPhone || booking.guest?.phone || "";
    const mealPlan = booking.package?.mealPlan || "BB";
    const totalAmt = resolveMonetaryAmount(confirmationAmount, booking.pricing?.totalPrice ?? 0);
    const advAmt = confirmationShowAdvanceBalance
      ? Math.max(0, Number(confirmationAdvanceAmount || 0))
      : totalAmt;
    const balAmt = confirmationShowAdvanceBalance ? Math.max(0, totalAmt - advAmt) : 0;

    const details = [
      `Booking Ref: ${booking.id}`,
      `Guest: ${guestName}${guestPhone ? ` (${guestPhone})` : ""}`,
      `Cabana(s): ${cabanasSummary}`,
      `Pax: ${booking.stay?.totalPax || 2} Guests`,
      `Meal Plan: ${mealPlan}${confirmationIncludeBbq ? " + BBQ Night" : ""}`,
      `Total: Rs. ${totalAmt.toLocaleString()} LKR`,
      confirmationShowAdvanceBalance
        ? `Advance Paid: Rs. ${advAmt.toLocaleString()} LKR | Balance Due: Rs. ${balAmt.toLocaleString()} LKR`
        : `Payment Status: ${confirmationPaymentStatus === "paid" ? "Paid in Full" : "Confirmed"}`,
    ].join("\n");

    const params = new URLSearchParams({
      action: "TEMPLATE",
      text: `${guestName} — ${cabanasSummary} (${booking.id})`,
      dates: `${dtStart}/${dtEnd}`,
      location: "Your Property, 123 Example Road, Your City",
      details,
    });

    if (typeof window !== "undefined" && (window.innerWidth <= 860 || /Android/i.test(navigator.userAgent))) {
      params.set("ref", booking.id || "");
      return `/admin/calendar?${params.toString()}`;
    }

    return `https://calendar.google.com/calendar/render?${params.toString()}`;
  };


  // Open Stay & Activities Guide Modal
  const openGuestGuideModal = (booking, defaultType = "pre_stay_2_weeks") => {
    if (!isFullAdmin || !booking) return;
    setGuideModalBooking(booking);
    setGuideTemplateType(defaultType);
    const guestName = booking.guest?.fullName || "Valued Guest";
    const phone = booking.guest?.phone || "";
    const email = booking.guest?.email || "";
    setGuideGuestName(guestName);
    setGuidePhone(phone);
    setGuideEmail(email);
    setGuideFeedback(null);
    setCopiedGuideText(false);

    const initialSubject =
      defaultType === "during_stay_activities"
        ? `🌿 Curated Activities & Experiences During Your Stay - Your Property`
        : `🌿 Important Information & Activities for Your Upcoming Stay - Your Property`;
    setGuideSubject(initialSubject);

    const initialText = buildGuideMessageText(booking, defaultType);
    setGuideMessageText(initialText);
  };

  // Dispatch Stay & Activities Guide via WhatsApp and/or Email
  const handleSendGuestGuide = async (channels = { whatsapp: true, email: true }) => {
    if (!isFullAdmin || !guideModalBooking) return;
    const activePass = getActivePass();
    setGuideIsSending(true);
    setGuideFeedback(null);

    const formattedPhone = formatPhoneForWhatsApp(guidePhone);
    const waUrl = formattedPhone
      ? `https://wa.me/${formattedPhone}?text=${encodeURIComponent(guideMessageText)}`
      : null;

    let emailSentResult = false;
    let emailErrorResult = null;

    if (channels.email && guideEmail) {
      try {
        const res = await fetch("/api/send-guest-guide", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            passcode: activePass,
            bookingId: guideModalBooking.id,
            guestName: guideGuestName,
            phone: guidePhone,
            email: guideEmail,
            messageSubject: guideSubject,
            messageText: guideMessageText,
            templateType: guideTemplateType,
          }),
        });

        const data = await res.json().catch(() => null);
        if (res.ok && data?.success) {
          emailSentResult = Boolean(data.emailSent);
          emailErrorResult = data.emailError || null;
        } else if (data?.error || data?.emailError) {
          emailErrorResult = data.emailError || data.error;
        }
      } catch (err) {
        console.warn("Server guest guide dispatch error:", err);
        emailErrorResult = err?.message || "Network error";
      }
    }

    if (channels.whatsapp && waUrl) {
      window.open(waUrl, "_blank");
    }

    setGuideIsSending(false);

    let emailStatusText = null;
    if (channels.email && guideEmail) {
      if (emailSentResult) {
        emailStatusText = `✓ Activity guide email successfully delivered to ${guideEmail}.`;
      } else if (emailErrorResult) {
        emailStatusText = `⚠️ Email delivery notice: ${emailErrorResult}`;
      } else {
        emailStatusText = `ℹ️ Email logged for ${guideEmail}.`;
      }
    }

    const feedbackMsg = [
      channels.whatsapp && waUrl ? "WhatsApp message opened." : null,
      emailStatusText,
    ]
      .filter(Boolean)
      .join(" ");

    setGuideFeedback({
      type: "success",
      message: feedbackMsg || "Message dispatched successfully.",
      waUrl,
      mailtoUrl: guideEmail
        ? `mailto:${guideEmail}?subject=${encodeURIComponent(guideSubject)}&body=${encodeURIComponent(guideMessageText)}`
        : null,
    });

    setNotifSuccessMsg(`✓ Stay & activities guide sent for booking ${guideModalBooking.id}.`);
    setTimeout(() => setNotifSuccessMsg(""), 6000);
  };

  const confirmedNotifSet = useMemo(() => new Set(confirmedNotifIds), [confirmedNotifIds]);

  // Unified bookings list: merges structured store bookings + pending website reservations from alerts
  const allReservations = useMemo(() => {
    const list = (bookings || []).filter(Boolean);
    const existingIds = new Set();
    for (const b of list) {
      if (b.id) existingIds.add(String(b.id).toLowerCase());
      if (b.notifId) existingIds.add(String(b.notifId).toLowerCase());
    }

    // Integrate live notifications that have booking details (e.g. PRR-227857)
    (notifications || []).forEach((n) => {
      if (!n) return;
      const notifIdStr = String(n.id || "");
      const titleStr = String(n.title || "");
      const tags = Array.isArray(n.tags) ? n.tags : [];
      const isTestAlert =
        n.type === "test_alert" ||
        n.rawPayload?.type === "test_alert" ||
        notifIdStr.startsWith("test_notif_") ||
        tags.includes("test_alert") ||
        /\b(Admin|Android)?\s*Test Alert\b/i.test(titleStr);
      // Never treat device login security alerts or test push alerts as bookings
      if (
        n.type === "device_login_request" ||
        notifIdStr.startsWith("devreq_") ||
        /New Device Login Request/i.test(titleStr) ||
        isTestAlert
      ) {
        return;
      }

      const parsed = parseBookingDetails(n.message);
      const isBookingNotification = Boolean(
        parsed?.ref ||
        n.bookingId ||
        notifIdStr.startsWith("book_notif_") ||
        /New Booking/i.test(titleStr)
      );
      if (!isBookingNotification) return;

      const refId = parsed?.ref || n.bookingId || n.id;
      if (!refId) return;

      const candidateKeys = [refId, n.id, n.bookingId]
        .filter(Boolean)
        .map((k) => String(k).toLowerCase());
      const alreadyExists = candidateKeys.some((k) => existingIds.has(k));

      if (!alreadyExists) {
        candidateKeys.forEach((k) => existingIds.add(k));
        const isNotifCancelled =
          isCancelledStatus(n.status) ||
          isCancelledStatus(n.rawPayload?.status) ||
          Boolean(n.cancelled || n.canceled);
        const isConfirmed =
          !isNotifCancelled &&
          (n.isConfirmed || confirmedNotifSet.has(n.id) || confirmedNotifSet.has(refId));

        const stayNights =
          parsed && parsed.checkIn && parsed.checkOut
            ? getStayDatesArray(parsed.checkIn, parsed.checkOut)
            : [];

        list.push({
          id: refId,
          notifId: n.id,
          createdAt: n.time ? new Date(n.time * 1000).toISOString() : new Date().toISOString(),
          status: isNotifCancelled ? "cancelled" : isConfirmed ? "confirmed" : "pending",
          source: "website",
          guest: {
            fullName: parsed?.guestName || n.title?.replace(/^New Booking:\s*/i, "").replace(/\s*\(.*\)$/, "") || "Website Guest",
            phone: parsed?.phone || "",
            email: "",
            nicOrPassport: "",
          },
          stay: {
            checkIn: parsed?.checkIn || "Pending",
            checkOut: parsed?.checkOut || "Pending",
            nights: stayNights.length || 1,
            stayDates: stayNights,
            totalPax: (parsed?.bookedRooms || []).length * 2 || 2,
          },
          allocatedRooms: parsed?.bookedRooms && parsed.bookedRooms.length > 0 ? parsed.bookedRooms : [1],
          rooms: (parsed?.bookedRooms || [1]).map((roomId) => ({
            cabanaId: roomId,
            cabanaName: CABANA_NAMES[roomId] || `Room ${roomId}`,
            type: roomId <= 4 ? "Triple" : roomId === 5 ? "Quadruple" : "Family",
            adults: roomId <= 4 ? 2 : roomId === 5 ? 3 : 4,
            children6to11: 0,
            childrenUnder5: 0,
          })),
          package: {
            mealPlan: "BB",
            extraOption: n.message?.includes("BBQ") ? "BBQ" : "None",
            specialRequests: n.message || "",
          },
          pricing: {
            totalPrice: parsed?.totalPrice || 0,
            currency: "LKR",
          },
          rawNotification: n,
        });
      }
    });

    const normalized = list.map((b) => {
      const effectiveStatus = getEffectiveBookingStatus(b);
      return effectiveStatus !== b.status ? { ...b, status: effectiveStatus } : b;
    });

    return isVisitor ? normalized.map(censorBookingForVisitor) : normalized;
  }, [bookings, notifications, confirmedNotifSet, isVisitor]);

  const deferredBookingSearch = useDeferredValue(bookingSearch);

  // Filtered bookings list (with structured bookings + merged website notifications)
  const reservationByIdMap = useMemo(() => {
    const map = new Map();
    for (const r of allReservations) {
      if (r && r.id) map.set(String(r.id).toLowerCase(), r);
    }
    return map;
  }, [allReservations]);

  const todayOps = useMemo(() => classifyTodayOperations(allReservations), [allReservations]);

  const filteredBookings = useMemo(() => {
    const q = deferredBookingSearch.toLowerCase().trim();
    const list = allReservations.filter((b) => {
      if (bookingOpFilter !== "all" && !matchesOperationFilter(b, bookingOpFilter)) return false;
      if (statusFilter !== "all" && b.status !== statusFilter) return false;
      // Date-range filter: keep stays that overlap [dateFrom, dateTo]
      const ci = b.stay?.checkIn || "";
      const co = b.stay?.checkOut || ci;
      if (dateFrom && /^\d{4}/.test(co) && co < dateFrom) return false;
      if (dateTo && /^\d{4}/.test(ci) && ci > dateTo) return false;
      if ((dateFrom || dateTo) && !/^\d{4}/.test(ci)) return false;
      if (!q) return true;
      return (
        (b.id || "").toLowerCase().includes(q) ||
        (b.guest?.fullName || "").toLowerCase().includes(q) ||
        (b.guest?.phone || "").toLowerCase().includes(q) ||
        (b.stay?.checkIn || "").includes(q) ||
        (b.stay?.checkOut || "").includes(q) ||
        (b.package?.specialRequests || "").toLowerCase().includes(q)
      );
    });

    const price = (b) => Number(b.pricing?.totalPrice) || 0;
    const ciKey = (b) => (/^\d{4}/.test(b.stay?.checkIn || "") ? b.stay.checkIn : "");
    const sorters = {
      checkin_desc: (a, b) => ciKey(b).localeCompare(ciKey(a)),
      checkin_asc: (a, b) => (ciKey(a) || "9999").localeCompare(ciKey(b) || "9999"),
      created_desc: (a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")),
      price_desc: (a, b) => price(b) - price(a),
      price_asc: (a, b) => price(a) - price(b),
      name_asc: (a, b) => (a.guest?.fullName || "").localeCompare(b.guest?.fullName || ""),
    };
    return list.toSorted(sorters[sortBy] || sorters.checkin_desc);
  }, [allReservations, statusFilter, bookingOpFilter, deferredBookingSearch, sortBy, dateFrom, dateTo]);

  const totalPages = Math.max(1, Math.ceil(filteredBookings.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedBookings = useMemo(
    () => filteredBookings.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filteredBookings, safePage, pageSize]
  );
  const filteredTotalValue = useMemo(
    () =>
      filteredBookings
        .filter((b) => !isCancelledStatus(b.status))
        .reduce((s, b) => s + (Number(b.pricing?.totalPrice) || 0), 0),
    [filteredBookings]
  );

  // O(1) Set for seen notification lookups across unread count & Live Alerts list
  const seenNotifSet = useMemo(() => new Set(seenNotifIds), [seenNotifIds]);

  const unreadNotifCount = useMemo(
    () => (notifications || []).filter((n) => !seenNotifSet.has(n.id)).length,
    [notifications, seenNotifSet]
  );

  // Reflect unread count in the browser tab title
  useEffect(() => {
    if (typeof document === "undefined") return;
    const base = "Admin • Urban Eats (Pvt) Ltd";
    document.title = isAuthenticated && unreadNotifCount > 0 ? `(${unreadNotifCount}) ${base}` : base;
  }, [unreadNotifCount, isAuthenticated]);

  // Close open modals on Escape key
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k" && isAuthenticated) {
        e.preventDefault();
        setShowCommandPalette((prev) => !prev);
        return;
      }
      const tag = e.target?.tagName;
      const isTyping = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || e.target?.isContentEditable;
      if (!isTyping && e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        if (quickSearchInputRef.current) {
          quickSearchInputRef.current.removeAttribute("readonly");
          quickSearchInputRef.current.focus();
        } else if (isAuthenticated) {
          setShowCommandPalette(true);
        }
        return;
      }
      if (!isTyping && (e.key === "n" || e.key === "N") && !e.metaKey && !e.ctrlKey && !e.altKey && isFullAdmin) {
        e.preventDefault();
        setShowManualModal(true);
        return;
      }
      if (e.key !== "Escape") return;
      if (showCommandPalette) {
        setShowCommandPalette(false);
      } else if (confirmDialog) {
        confirmDialog.resolve(false);
        setConfirmDialog(null);
      } else if (pendingDeleteNotification) {
        setPendingDeleteNotification(null);
      } else if (pendingConfirmNotification) {
        setPendingConfirmNotification(null);
      } else if (showAddDeviceModal) {
        setShowAddDeviceModal(false);
      } else if (unregisteredModal) {
        setUnregisteredModal(false);
      } else if (voucherBooking) {
        setVoucherBooking(null);
      } else if (inquiryModalBooking) {
        setInquiryModalBooking(null);
      } else if (guideModalBooking) {
        setGuideModalBooking(null);
      } else if (confirmationModalBooking) {
        setConfirmationModalBooking(null);
      } else if (editStayModalBooking) {
        setEditStayModalBooking(null);
      } else if (showManualModal) {
        setShowManualModal(false);
      } else if (showRateCalcModal) {
        setShowRateCalcModal(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    isAuthenticated,
    isFullAdmin,
    showCommandPalette,
    confirmDialog,
    pendingDeleteNotification,
    pendingConfirmNotification,
    showAddDeviceModal,
    unregisteredModal,
    voucherBooking,
    inquiryModalBooking,
    guideModalBooking,
    confirmationModalBooking,
    editStayModalBooking,
    showManualModal,
    showRateCalcModal,
  ]);

  // Android / Mobile Back Button & History Navigation (no UI changes)
  const modalHistoryPushedRef = useRef(false);
  const ignoreNextPopRef = useRef(false);

  const hasOpenModal = Boolean(
    showCommandPalette ||
      confirmDialog ||
      pendingDeleteNotification ||
      pendingConfirmNotification ||
      showAddDeviceModal ||
      unregisteredModal ||
      voucherBooking ||
      inquiryModalBooking ||
      guideModalBooking ||
      confirmationModalBooking ||
      editStayModalBooking ||
      showManualModal ||
      showRateCalcModal
  );

  const navigateToTab = (nextTab) => {
    if (isVisitor && (nextTab === "alerts" || nextTab === "settings" || nextTab === "bulk")) return;
    if (nextTab !== activeTab) {
      setActiveTab(nextTab);
      if (typeof window !== "undefined") {
        window.history.pushState({ pmsNav: "tab", tab: nextTab }, "");
      }
    }
    if (typeof window !== "undefined") {
      const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
      window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
    }
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (hasOpenModal && !modalHistoryPushedRef.current) {
      window.history.pushState({ pmsNav: "modal", tab: activeTab }, "");
      modalHistoryPushedRef.current = true;
    } else if (!hasOpenModal && modalHistoryPushedRef.current) {
      modalHistoryPushedRef.current = false;
      if (window.history.state?.pmsNav === "modal") {
        ignoreNextPopRef.current = true;
        window.history.back();
      }
    }
  }, [hasOpenModal, activeTab]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onPopState = (e) => {
      if (ignoreNextPopRef.current) {
        ignoreNextPopRef.current = false;
        return;
      }
      if (hasOpenModal) {
        modalHistoryPushedRef.current = false;
        if (showCommandPalette) setShowCommandPalette(false);
        else if (confirmDialog) {
          confirmDialog.resolve(false);
          setConfirmDialog(null);
        } else if (pendingDeleteNotification) setPendingDeleteNotification(null);
        else if (pendingConfirmNotification) setPendingConfirmNotification(null);
        else if (showAddDeviceModal) setShowAddDeviceModal(false);
        else if (unregisteredModal) setUnregisteredModal(false);
        else if (voucherBooking) setVoucherBooking(null);
        else if (inquiryModalBooking) setInquiryModalBooking(null);
        else if (guideModalBooking) setGuideModalBooking(null);
        else if (confirmationModalBooking) setConfirmationModalBooking(null);
        else if (editStayModalBooking) setEditStayModalBooking(null);
        else if (showManualModal) setShowManualModal(false);
        else if (showRateCalcModal) setShowRateCalcModal(false);
        return;
      }
      if (e.state?.pmsNav === "tab" && e.state?.tab) {
        setActiveTab(e.state.tab);
        window.scrollTo({ top: 0, behavior: "auto" });
      } else if (activeTab !== "command") {
        setActiveTab("command");
        window.scrollTo({ top: 0, behavior: "auto" });
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [
    hasOpenModal,
    activeTab,
    showCommandPalette,
    confirmDialog,
    pendingDeleteNotification,
    pendingConfirmNotification,
    showAddDeviceModal,
    unregisteredModal,
    voucherBooking,
    inquiryModalBooking,
    guideModalBooking,
    confirmationModalBooking,
    editStayModalBooking,
    showManualModal,
    showRateCalcModal,
  ]);

  // Filtered push notifications list based on deferred search query (fast path checks raw text before regex parsing)
  const filteredNotifications = useMemo(() => {
    const q = deferredBookingSearch.toLowerCase().trim();
    if (!q) return notifications || [];
    return (notifications || []).filter((n) => {
      if (
        (n.id || "").toLowerCase().includes(q) ||
        (n.title || "").toLowerCase().includes(q) ||
        (n.message || "").toLowerCase().includes(q)
      ) {
        return true;
      }
      const parsed = parseBookingDetails(n.message);
      return (
        (parsed?.ref || "").toLowerCase().includes(q) ||
        (parsed?.guestName || "").toLowerCase().includes(q) ||
        (parsed?.phone || "").toLowerCase().includes(q) ||
        (parsed?.checkIn || "").includes(q) ||
        (parsed?.checkOut || "").includes(q)
      );
    });
  }, [notifications, deferredBookingSearch]);

  const sortedBookedDates = useMemo(() => Object.keys(bookedData || {}).sort(), [bookedData]);

  return (
    <main
      className="admin-main"
      style={{
        minHeight: "100vh",
        backgroundColor: "#06110c",
        color: "#fff",
        padding: isAuthenticated ? "0" : "50px 20px 80px",
      }}
    >
      <div style={isAuthenticated ? undefined : { maxWidth: "1100px", margin: "0 auto" }}>
        {!isAuthenticated && (
          <>
            {/* Back to Website Link & Language Selector */}
            <div style={{ marginBottom: "24px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", position: "relative", zIndex: 60 }}>
              <Link
                href="/"
                className="btn-outline"
                style={{ padding: "0.5rem 1.1rem", fontSize: "0.78rem", textDecoration: "none" }}
              >
                &larr; {t("admin.backToWebsite", "Back to Resort Website")}
              </Link>
              <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                <LanguageDropdown compact align="right" />
              </div>
            </div>

            {/* Header */}
            <div style={{ textAlign: "center", marginBottom: "36px" }}>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "8px",
                  background: "rgba(226, 185, 112, 0.15)",
                  border: "1px solid var(--border-gold)",
                  padding: "6px 14px",
                  borderRadius: "9999px",
                  color: "var(--color-gold)",
                  fontSize: "0.82rem",
                  fontWeight: 600,
                  marginBottom: "1rem",
                }}
              >
                <ShieldCheck size={16} />
                <span>{t("admin.portalBadge", "Urban Eats Operations & Catering Portal")}</span>
              </div>
              <h1 className="font-serif" style={{ fontSize: "2.4rem", color: "#fff", marginBottom: "0.5rem" }}>
                {t("admin.portalTitle", "Unified Booking & Inventory Command Center")}
              </h1>
              <p style={{ color: "var(--color-text-muted)", fontSize: "0.95rem", maxWidth: "700px", margin: "0 auto" }}>
                {t("admin.portalDesc", "Real-time cloud-synchronized reservation management, room-type inventory matrix, and instant guest WhatsApp confirmations across all 6 cabanas.")}
              </p>
            </div>
          </>
        )}

        {/* Authentication Card */}
        {!isAuthenticated ? (
          <LoginScreen
  authError={authError}
  authLoading={authLoading}
  clientDeviceId={clientDeviceId}
  clientDeviceName={clientDeviceName}
  deviceRegisterPass={deviceRegisterPass}
  handleLogin={handleLogin}
  passcode={passcode}
  registeringDevice={registeringDevice}
  setAuthError={setAuthError}
  setDeviceRegisterPass={setDeviceRegisterPass}
  setPasscode={setPasscode}
  setRegisteringDevice={setRegisteringDevice}
  setUnregisteredModal={setUnregisteredModal}
  setUsername={setUsername}
  t={t}
  unregisteredModal={unregisteredModal}
  username={username}
/>
        ) : (
          /* Authenticated PMS Workspace */
          <AdminShell
            activeTab={isVisitor && (activeTab === "alerts" || activeTab === "settings" || activeTab === "bulk") ? "command" : activeTab}
            onSelectTab={navigateToTab}
            isFullAdmin={isFullAdmin}
            isVisitor={isVisitor}
            currentUser={currentUser}
            unreadNotifCount={isVisitor ? 0 : unreadNotifCount}
            pendingCount={todayOps.pendingCount}
            bookingsCount={allReservations.filter((b) => isActiveBooking(b)).length}
            onOpenWalkIn={() => handleStartWalkInPreset()}
            onOpenRateCalculator={() => setShowRateCalcModal(true)}
            onOpenCommandPalette={() => setShowCommandPalette(true)}
            onRefresh={() => {
              fetchDatesAndBookings();
              if (!isVisitor) fetchNotifications();
            }}
            isRefreshing={loadingNotifs}
            onLogout={handleLogout}
            blockedDates={blockedDates}
            bookedData={bookedData}
            reservations={allReservations}
            onSelectBooking={(b) => openEditStayModal(b)}
            onStartWalkInForDate={(cabanaId, dateIso) =>
              handleStartWalkInPreset({ cabanaId, checkIn: dateIso, checkOut: addDaysToIsoDate(dateIso, 1) })
            }
            pushSubscribed={pushSubscribed}
            pushBusy={pushBusy}
            onTogglePush={handleToggleDevicePush}
          >
            {/* View Only / Visitor Banner Notification */}
            {!isFullAdmin && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  padding: "10px 16px",
                  borderRadius: "12px",
                  background: isVisitor ? "rgba(168, 85, 247, 0.12)" : "rgba(56, 189, 248, 0.12)",
                  border: isVisitor ? "1px solid rgba(168, 85, 247, 0.35)" : "1px solid rgba(56, 189, 248, 0.35)",
                  color: isVisitor ? "#e9d5ff" : "#bae6fd",
                  fontSize: "0.84rem",
                  marginBottom: "1rem",
                }}
              >
                <Eye size={18} style={{ color: isVisitor ? "#c084fc" : "#38bdf8", flexShrink: 0 }} />
                <div>
                  {isVisitor ? (
                    <>
                      <strong>{t("admin.visitorModeActive", "Visitor Mode Active (Censored):")}</strong>{" "}
                      {t("admin.visitorModeDesc", "You are viewing the resort portal with a temporary visitor account. Guest names, phone numbers, emails, notes, and authorized device lists are masked.")}
                    </>
                  ) : (
                    <>
                      <strong>{t("admin.viewOnlyActive", "View Only Mode Active:")}</strong>{" "}
                      {t(
                        "admin.viewOnlyDesc",
                        "You are logged in with read-only access. You can review reservations, inventory availability, and print guest bills. Room modification, status changes, and walk-in creation are disabled."
                      )}
                    </>
                  )}
                </div>
              </div>
            )}

            {/* Global Toast Banners */}
            {notifSuccessMsg && (
              <div
                role="status"
                style={{
                  padding: "10px 16px",
                  borderRadius: "12px",
                  marginBottom: "1rem",
                  background: "rgba(34, 197, 94, 0.14)",
                  border: "1px solid rgba(34, 197, 94, 0.4)",
                  color: "#86efac",
                  fontSize: "0.84rem",
                  fontWeight: 600,
                }}
              >
                {notifSuccessMsg}
              </div>
            )}
            {notifErrorMsg && (
              <div
                role="alert"
                style={{
                  padding: "10px 16px",
                  borderRadius: "12px",
                  marginBottom: "1rem",
                  background: "rgba(239, 68, 68, 0.14)",
                  border: "1px solid rgba(239, 68, 68, 0.4)",
                  color: "#fca5a5",
                  fontSize: "0.84rem",
                  fontWeight: 600,
                }}
              >
                {notifErrorMsg}
              </div>
            )}

            {/* URBAN EATS HUB: Catering Quote, Run Sheet & Grab N Go */}
            {activeTab === "urban_eats" && <UrbanEatsPanel />}

            {/* COMMAND CENTER: Today's Operations Cockpit */}
            {activeTab === "command" && (
              <CommandCenter
                reservations={allReservations}
                bookedData={bookedData}
                todayOps={todayOps}
                isFullAdmin={isFullAdmin}
                onAdjustBooking={(b) => openEditStayModal(b)}
                onQuickConfirm={(b) => handleBookingStatusChange(b, "confirmed", false)}
                onSendStayGuide={(b) => openGuestGuideModal(b)}
                onStartWalkInForCabana={(cabanaId) => handleStartWalkInPreset({ cabanaId })}
                onSelectTab={navigateToTab}
                onFilterBookings={(opKey) => {
                  navigateToTab("bookings");
                  if (opKey === "pending") {
                    setBookingOpFilter("all");
                    setStatusFilter("pending");
                  } else {
                    setStatusFilter("all");
                    setBookingOpFilter(opKey);
                  }
                }}
              />
            )}

            {/* REVENUE & YIELD ANALYTICS HUB */}
            {activeTab === "dashboard" && (
              <RevenueDashboard reservations={allReservations} bookedData={bookedData} />
            )}

            {/* INTERACTIVE CABANA TAPE CHART (14d / 30d Gantt) */}
            {activeTab === "matrix" && (
              <TapeChart
                reservations={allReservations}
                bookedData={bookedData}
                isFullAdmin={isFullAdmin}
                savingCell={Object.keys(pendingMatrixCells || {}).find((k) => pendingMatrixCells[k]) || null}
                onSelectBooking={(b) => openEditStayModal(b)}
                onToggleCellLock={(dateStr, roomId) => handleMatrixCellClick(dateStr, roomId)}
                onStartWalkIn={(cabanaId, dateIso) =>
                  handleStartWalkInPreset({ cabanaId, checkIn: dateIso, checkOut: addDaysToIsoDate(dateIso, 1) })
                }
              />
            )}

            {/* Today's Operations Quick Filter Strip inside Reservations */}
            {activeTab === "bookings" && (
              <TodayOpsStrip
                todayOps={todayOps}
                activeTab={activeTab}
                bookingOpFilter={bookingOpFilter}
                isFullAdmin={isFullAdmin}
                onSelectOpFilter={(nextKey) => {
                  setStatusFilter("all");
                  setBookingOpFilter(nextKey);
                }}
                onSelectPending={() => {
                  setBookingOpFilter("all");
                  setStatusFilter("pending");
                }}
                onClearOpFilter={() => setBookingOpFilter("all")}
              />
            )}

            {/* SECTION 1: Structured Reservations & Guest Lifecycle Management */}
            {<BookingsTab
  activeTab={activeTab}
  assigningBookingId={assigningBookingId}
  assigningRoomMode={assigningRoomMode}
  assigningRoomsDraft={assigningRoomsDraft}
  assigningSwapSource={assigningSwapSource}
  bookingSearch={bookingSearch}
  bookingsLoadError={bookingsLoadError}
  dateFrom={dateFrom}
  dateTo={dateTo}
  fetchDatesAndBookings={fetchDatesAndBookings}
  filteredBookings={filteredBookings}
  filteredTotalValue={filteredTotalValue}
  formatBookingCabanaLines={formatBookingCabanaLines}
  getOccupiedRoomsByOtherBookings={getOccupiedRoomsByOtherBookings}
  handleBookingStatusChange={handleBookingStatusChange}
  handleBulkStatusChange={handleBulkStatusChange}
  handleDeleteBookingRecord={handleDeleteBookingRecord}
  handleSaveBookingRooms={handleSaveBookingRooms}
  isBulkUpdating={isBulkUpdating}
  isFullAdmin={isFullAdmin}
  isSavingRoomAssignment={isSavingRoomAssignment}
  onOpenRateCalculator={() => setShowRateCalcModal(true)}
  openConfirmationModal={openConfirmationModal}
  openEditStayModal={openEditStayModal}
  openGoogleReviewModal={openGoogleReviewModal}
  openGuestGuideModal={openGuestGuideModal}
  openInquiryNoteModal={openInquiryNoteModal}
  pageSize={pageSize}
  pagedBookings={pagedBookings}
  safePage={safePage}
  selectedBookingIds={selectedBookingIds}
  setAssigningBookingId={setAssigningBookingId}
  setAssigningRoomMode={setAssigningRoomMode}
  setAssigningRoomsDraft={setAssigningRoomsDraft}
  setAssigningSwapSource={setAssigningSwapSource}
  setBookingSearch={setBookingSearch}
  setDateFrom={setDateFrom}
  setDateTo={setDateTo}
  setPage={setPage}
  setPageSize={setPageSize}
  setSelectedBookingIds={setSelectedBookingIds}
  setShowManualModal={setShowManualModal}
  setSortBy={setSortBy}
  setStatusFilter={setStatusFilter}
  setVoucherBooking={setVoucherBooking}
  sortBy={sortBy}
  statusFilter={statusFilter}
  t={t}
  totalPages={totalPages}
/>}

            {/* SECTION 2: Live Push Notifications & Booking Alerts */}
            {<AlertsTab
  activeTab={activeTab}
  allReservations={allReservations}
  bookedData={bookedData}
  bookingSearch={bookingSearch}
  confirmedNotifIds={confirmedNotifIds}
  deviceActionBusyId={deviceActionBusyId}
  deviceActionFeedback={deviceActionFeedback}
  fetchNotifications={fetchNotifications}
  filteredNotifications={filteredNotifications}
  getActivePass={getActivePass}
  getStayDatesArray={getStayDatesArray}
  handleBookingStatusChange={handleBookingStatusChange}
  handleDeviceRequestAction={handleDeviceRequestAction}
  handleToggleDevicePush={handleToggleDevicePush}
  isFullAdmin={isFullAdmin}
  isSendingTestNotif={isSendingTestNotif}
  lastSyncedAt={lastSyncedAt}
  loadingNotifs={loadingNotifs}
  markAllNotifsSeen={markAllNotifsSeen}
  markNotifSeen={markNotifSeen}
  notifications={notifications}
  onBookingMutated={fetchDatesAndBookings}
  openConfirmationModal={openConfirmationModal}
  openGuestGuideModal={openGuestGuideModal}
  parseBookingDetails={parseBookingDetails}
  pushBusy={pushBusy}
  pushSubscribed={pushSubscribed}
  pushSupported={pushSupported}
  reservationByIdMap={reservationByIdMap}
  seenNotifSet={seenNotifSet}
  sendTestAndroidNotification={sendTestAndroidNotification}
  setConfirmAlertRoomsDraft={setConfirmAlertRoomsDraft}
  setConfirmedNotifIds={setConfirmedNotifIds}
  setNotifSuccessMsg={setNotifSuccessMsg}
  setPendingConfirmNotification={setPendingConfirmNotification}
  setPendingDeleteNotification={setPendingDeleteNotification}
  t={t}
  testNotifResult={testNotifResult}
  unreadNotifCount={unreadNotifCount}
/>}

            {/* SECTION 3: Bulk Room Availability Control (Range or Single Date) & SECTION 4 */}
            {<BulkTab
  activeTab={activeTab}
  adminBlocks={adminBlocks}
  blockReason={blockReason}
  bookedData={bookedData}
  endDate={endDate}
  handleToggleDate={handleToggleDate}
  handleToggleRange={handleToggleRange}
  isFullAdmin={isFullAdmin}
  loading={loading}
  mode={mode}
  selectAllRooms={selectAllRooms}
  selectedDate={selectedDate}
  selectedRooms={selectedRooms}
  setBlockReason={setBlockReason}
  setEndDate={setEndDate}
  setMode={setMode}
  setSelectedDate={setSelectedDate}
  setSelectedRooms={setSelectedRooms}
  setStartDate={setStartDate}
  setStatusMsg={setStatusMsg}
  sortedBookedDates={sortedBookedDates}
  startDate={startDate}
  statusMsg={statusMsg}
  t={t}
  toggleRoomSelection={toggleRoomSelection}
/>}

            {/* SECTION 6: Vercel Global Config Website Settings */}
            {!isVisitor && (
              <SettingsTab
                activeTab={activeTab}
                addingDevice={addingDevice}
                authorizedDevicesList={authorizedDevicesList}
                clientDeviceId={clientDeviceId}
                creatingVisitor={creatingVisitor}
                fetchAuthorizedDevices={fetchAuthorizedDevices}
                fetchSettings={fetchSettings}
                fetchVisitorAccounts={fetchVisitorAccounts}
                handleAuthorizeNewDevice={handleAuthorizeNewDevice}
                handleCreateVisitorAccount={handleCreateVisitorAccount}
                handleRevokeDevice={handleRevokeDevice}
                handleRevokeVisitorAccount={handleRevokeVisitorAccount}
                handleSaveSettings={handleSaveSettings}
                handleSyncReviewsNow={handleSyncReviewsNow}
                handleToggleDeviceActive={handleToggleDeviceActive}
                handleUpdateDeviceRole={handleUpdateDeviceRole}
                isFullAdmin={isFullAdmin}
                loadingDevices={loadingDevices}
                loadingSettings={loadingSettings}
                loadingVisitors={loadingVisitors}
                newDevId={newDevId}
                newDevName={newDevName}
                newDevUser={newDevUser}
                reviewsSyncInfo={reviewsSyncInfo}
                savingSettings={savingSettings}
                setNewDevId={setNewDevId}
                setNewDevName={setNewDevName}
                setNewDevUser={setNewDevUser}
                setShowAddDeviceModal={setShowAddDeviceModal}
                setWebsiteSettings={setWebsiteSettings}
                settingsFeedback={settingsFeedback}
                showAddDeviceModal={showAddDeviceModal}
                syncingReviews={syncingReviews}
                t={t}
                visitorAccounts={visitorAccounts}
                websiteSettings={websiteSettings}
              />
            )}
          </AdminShell>
        )}

        {/* MANUAL WALK-IN / PHONE BOOKING MODAL */}
        <AnimatePresence>
          {<ManualBookingModal
  blockedDates={blockedDates}
  bookedData={bookedData}
  getOccupiedRoomsByOtherBookings={getOccupiedRoomsByOtherBookings}
  handleCreateManualBooking={handleCreateManualBooking}
  manualActiveCalendarField={manualActiveCalendarField}
  manualAdditionalAdults={manualAdditionalAdults}
  manualCheckIn={manualCheckIn}
  manualCheckOut={manualCheckOut}
  manualDateWarning={manualDateWarning}
  manualDiscountType={manualDiscountType}
  manualDiscountVal={manualDiscountVal}
  manualEmail={manualEmail}
  manualError={manualError}
  manualExtra={manualExtra}
  manualGuestName={manualGuestName}
  manualMealPlan={manualMealPlan}
  manualNic={manualNic}
  manualNotes={manualNotes}
  manualPhone={manualPhone}
  manualPrice={manualPrice}
  manualRooms={manualRooms}
  manualRoomsConfig={manualRoomsConfig}
  manualSaving={manualSaving}
  manualStatus={manualStatus}
  pricingSettings={websiteSettings?.pricing || null}
  setManualActiveCalendarField={setManualActiveCalendarField}
  setManualAdditionalAdults={setManualAdditionalAdults}
  setManualCheckIn={setManualCheckIn}
  setManualCheckOut={setManualCheckOut}
  setManualDateWarning={setManualDateWarning}
  setManualDiscountType={setManualDiscountType}
  setManualDiscountVal={setManualDiscountVal}
  setManualEmail={setManualEmail}
  setManualExtra={setManualExtra}
  setManualGuestName={setManualGuestName}
  setManualMealPlan={setManualMealPlan}
  setManualNic={setManualNic}
  setManualNotes={setManualNotes}
  setManualPax={setManualPax}
  setManualPhone={setManualPhone}
  setManualPrice={setManualPrice}
  setManualRooms={setManualRooms}
  setManualRoomsConfig={setManualRoomsConfig}
  setManualStatus={setManualStatus}
  setShowManualModal={setShowManualModal}
  showManualModal={showManualModal}
  t={t}
/>}
        </AnimatePresence>

        {/* PRINTABLE GUEST VOUCHER MODAL */}
        <AnimatePresence>
          {<VoucherModal
  isVisitor={isVisitor}
  setVoucherBooking={setVoucherBooking}
  voucherBooking={voucherBooking}
/>}
        </AnimatePresence>

        {/* ACCIDENTAL DELETION PREVENTION MODAL */}
        <AnimatePresence>
          {<DeleteNotificationModal
  confirmDeleteNotification={confirmDeleteNotification}
  isDeletingNotif={isDeletingNotif}
  pendingDeleteNotification={pendingDeleteNotification}
  setPendingDeleteNotification={setPendingDeleteNotification}
/>}
        </AnimatePresence>

        {/* BOOKING CONFIRMATION & LOCK MODAL */}
        <AnimatePresence>
          {<ConfirmNotificationModal
  confirmAlertRoomsDraft={confirmAlertRoomsDraft}
  getStayDatesArray={getStayDatesArray}
  handleConfirmBookingAction={handleConfirmBookingAction}
  isConfirmingBooking={isConfirmingBooking}
  parseBookingDetails={parseBookingDetails}
  pendingConfirmNotification={pendingConfirmNotification}
  setConfirmAlertRoomsDraft={setConfirmAlertRoomsDraft}
  setPendingConfirmNotification={setPendingConfirmNotification}
/>}
        </AnimatePresence>

        {/* PAYMENT CONFIRMATION & NOTE DISPATCH MODAL */}
        <AnimatePresence>
          {isFullAdmin && <ConfirmationNoteModal
  buildConfirmationNoteText={buildConfirmationNoteText}
  buildGoogleCalendarUrl={buildGoogleCalendarUrl}
  confirmationAdvanceAmount={confirmationAdvanceAmount}
  confirmationAmount={confirmationAmount}
  confirmationBbqPrice={confirmationBbqPrice}
  confirmationEmail={confirmationEmail}
  confirmationFeedback={confirmationFeedback}
  confirmationIncludeBbq={confirmationIncludeBbq}
  confirmationIsSending={confirmationIsSending}
  confirmationModalBooking={confirmationModalBooking}
  confirmationNoteText={confirmationNoteText}
  confirmationPaymentStatus={confirmationPaymentStatus}
  confirmationPhone={confirmationPhone}
  confirmationRooms={confirmationRooms}
  confirmationShowAdvanceBalance={confirmationShowAdvanceBalance}
  copiedNote={copiedNote}
  getOccupiedRoomsByOtherBookings={getOccupiedRoomsByOtherBookings}
  handleConfirmAndSendNote={handleConfirmAndSendNote}
  setConfirmationAdvanceAmount={setConfirmationAdvanceAmount}
  setConfirmationAmount={setConfirmationAmount}
  setConfirmationEmail={setConfirmationEmail}
  setConfirmationFeedback={setConfirmationFeedback}
  setConfirmationIncludeBbq={setConfirmationIncludeBbq}
  setConfirmationModalBooking={setConfirmationModalBooking}
  setConfirmationNoteText={setConfirmationNoteText}
  setConfirmationPaymentStatus={setConfirmationPaymentStatus}
  setConfirmationPhone={setConfirmationPhone}
  setConfirmationRooms={setConfirmationRooms}
  setConfirmationShowAdvanceBalance={setConfirmationShowAdvanceBalance}
  setCopiedNote={setCopiedNote}
  t={t}
/>}
        </AnimatePresence>

        {/* MODIFY STAY DATES, PAX & ROOM ALLOCATION MODAL */}
        <AnimatePresence>
          {isFullAdmin && <EditStayModal
  allReservations={allReservations}
  applyEditStayDiscount={applyEditStayDiscount}
  calculateBookingTariff={calculateBookingTariff}
  editStayCheckIn={editStayCheckIn}
  editStayCheckOut={editStayCheckOut}
  editStayDiscountType={editStayDiscountType}
  editStayDiscountVal={editStayDiscountVal}
  editStayEmail={editStayEmail}
  editStayError={editStayError}
  editStayExtraOption={editStayExtraOption}
  editStayForce={editStayForce}
  editStayGuestName={editStayGuestName}
  editStayIsSaving={editStayIsSaving}
  editStayMealPlan={editStayMealPlan}
  editStayModalBooking={editStayModalBooking}
  editStayNic={editStayNic}
  editStayNotes={editStayNotes}
  editStayPax={editStayPax}
  editStayPhone={editStayPhone}
  editStayPrice={editStayPrice}
  editStayRoomMode={editStayRoomMode}
  editStayRooms={editStayRooms}
  editStayRoomsConfig={editStayRoomsConfig}
  editStaySwapSource={editStaySwapSource}
  getOccupiedRoomsByOtherBookings={getOccupiedRoomsByOtherBookings}
  handleSaveStayChanges={handleSaveStayChanges}
  setEditStayCheckIn={setEditStayCheckIn}
  setEditStayCheckOut={setEditStayCheckOut}
  setEditStayDiscountType={setEditStayDiscountType}
  setEditStayDiscountVal={setEditStayDiscountVal}
  setEditStayEmail={setEditStayEmail}
  setEditStayError={setEditStayError}
  setEditStayExtraOption={setEditStayExtraOption}
  setEditStayForce={setEditStayForce}
  setEditStayGuestName={setEditStayGuestName}
  setEditStayMealPlan={setEditStayMealPlan}
  setEditStayModalBooking={setEditStayModalBooking}
  setEditStayNic={setEditStayNic}
  setEditStayNotes={setEditStayNotes}
  setEditStayPax={setEditStayPax}
  setEditStayPhone={setEditStayPhone}
  setEditStayPrice={setEditStayPrice}
  setEditStayRoomMode={setEditStayRoomMode}
  setEditStayRooms={setEditStayRooms}
  setEditStayRoomsConfig={setEditStayRoomsConfig}
  setEditStaySwapSource={setEditStaySwapSource}
  t={t}
/>}
        </AnimatePresence>

        {/* GUEST STAY & ACTIVITIES GUIDE DISPATCH MODAL */}
        <AnimatePresence>
          {isFullAdmin && <GuestGuideModal
  buildGuideMessageText={buildGuideMessageText}
  copiedGuideText={copiedGuideText}
  guideEmail={guideEmail}
  guideFeedback={guideFeedback}
  guideGuestName={guideGuestName}
  guideIsSending={guideIsSending}
  guideMessageText={guideMessageText}
  guideModalBooking={guideModalBooking}
  guidePhone={guidePhone}
  guideSubject={guideSubject}
  guideTemplateType={guideTemplateType}
  handleSendGuestGuide={handleSendGuestGuide}
  setCopiedGuideText={setCopiedGuideText}
  setGuideEmail={setGuideEmail}
  setGuideFeedback={setGuideFeedback}
  setGuideMessageText={setGuideMessageText}
  setGuideModalBooking={setGuideModalBooking}
  setGuidePhone={setGuidePhone}
  setGuideSubject={setGuideSubject}
  setGuideTemplateType={setGuideTemplateType}
/>}
        </AnimatePresence>

        {/* PENDING INQUIRY NOTE MODAL */}
        <AnimatePresence>
          {isFullAdmin && <InquiryNoteModal
  buildPendingInquiryNoteText={buildPendingInquiryNoteText}
  copiedInquiry={copiedInquiry}
  handleSendInquiryNote={handleSendInquiryNote}
  inquiryEmail={inquiryEmail}
  inquiryFeedback={inquiryFeedback}
  inquiryIsSending={inquiryIsSending}
  inquiryModalBooking={inquiryModalBooking}
  inquiryNoteText={inquiryNoteText}
  inquiryPhone={inquiryPhone}
  setCopiedInquiry={setCopiedInquiry}
  setInquiryEmail={setInquiryEmail}
  setInquiryFeedback={setInquiryFeedback}
  setInquiryModalBooking={setInquiryModalBooking}
  setInquiryNoteText={setInquiryNoteText}
  setInquiryPhone={setInquiryPhone}
/>}
        </AnimatePresence>

        {/* GOOGLE MAPS REVIEW REQUEST MODAL */}
        <AnimatePresence>
          {isFullAdmin && (
            <GoogleReviewModal
              buildGoogleReviewRequestText={buildGoogleReviewRequestText}
              copiedReview={copiedReview}
              handleSendReviewRequest={handleSendReviewRequest}
              reviewEmail={reviewEmail}
              reviewFeedback={reviewFeedback}
              reviewIsSending={reviewIsSending}
              reviewModalBooking={reviewModalBooking}
              reviewMessageText={reviewMessageText}
              reviewPhone={reviewPhone}
              setCopiedReview={setCopiedReview}
              setReviewEmail={setReviewEmail}
              setReviewFeedback={setReviewFeedback}
              setReviewModalBooking={setReviewModalBooking}
              setReviewMessageText={setReviewMessageText}
              setReviewPhone={setReviewPhone}
            />
          )}
        </AnimatePresence>

        {/* CALCULATIONS / RATES MODAL */}
        <AnimatePresence>
          {showRateCalcModal && (
            <RateCalculatorModal
              isOpen={showRateCalcModal}
              onClose={() => setShowRateCalcModal(false)}
              pricingSettings={websiteSettings?.pricing || null}
            />
          )}
        </AnimatePresence>
      </div>

      {/* Toast Notifications */}
      {<ToastStack
  setToasts={setToasts}
  toasts={toasts}
/>}

      {/* In-App Confirmation Modal */}
      {<ConfirmDialogModal
  confirmDialog={confirmDialog}
  setConfirmDialog={setConfirmDialog}
/>}

      {/* Command Palette (Cmd+K / /) */}
      {isAuthenticated && (
        <CommandPalette
          isOpen={showCommandPalette}
          onClose={() => setShowCommandPalette(false)}
          reservations={allReservations}
          isFullAdmin={isFullAdmin}
          onSelectBooking={(b) => (isFullAdmin ? openEditStayModal(b) : setVoucherBooking(b))}
          onSelectTab={navigateToTab}
          onOpenWalkIn={() => handleStartWalkInPreset()}
        />
      )}

      {/* Floating alerts shortcut with unread badge */}
      {isAuthenticated && (
        <a
          href="#live-push-alerts-feed"
          id="notif-fab"
          className="notif-fab"
          aria-label={`${unreadNotifCount} unread alerts`}
          onClick={(e) => {
            e.preventDefault();
            navigateToTab("alerts");
            setTimeout(() => {
              const el = document.getElementById("live-push-alerts-feed");
              if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
            }, 80);
          }}
        >
          <Bell size={22} />
          {unreadNotifCount > 0 && <span className="notif-badge">{unreadNotifCount > 99 ? "99+" : unreadNotifCount}</span>}
        </a>
      )}
    </main>
  );
}
