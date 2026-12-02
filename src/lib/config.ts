/** Always read from process.env at access time (Next can load .env.local after module init). */
export const config = {
  appName: "Vidya Niketan School",
  get appUrl() {
    return process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  },
  get demoAmountPaise() {
    return Number(process.env.DEMO_AMOUNT_PAISE || 9900);
  },
  get referralRewardPaise() {
    return Number(process.env.REFERRAL_REWARD_PAISE || 5000);
  },
  get seatHoldMinutes() {
    return Number(process.env.SEAT_HOLD_MINUTES || 15);
  },
  get demoJoinUrl() {
    return process.env.DEMO_JOIN_URL || process.env.SCHOOL_ENQUIRY_FORM_URL || "https://school.example/enquiry";
  },
  get jwtSecret() {
    return process.env.ADMIN_JWT_SECRET || "dev-only-change-me";
  },
  jwtTtlSeconds: 60 * 60 * 24 * 7,
  get whatsapp() {
    return {
      token: process.env.WHATSAPP_ACCESS_TOKEN || "",
      phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID || "",
      verifyToken: process.env.WHATSAPP_VERIFY_TOKEN || "",
      appSecret: process.env.WHATSAPP_APP_SECRET || "",
      apiVersion: process.env.WHATSAPP_API_VERSION || "v21.0",
    };
  },
  get razorpay() {
    return {
      keyId: process.env.RAZORPAY_KEY_ID || "",
      keySecret: process.env.RAZORPAY_KEY_SECRET || "",
      webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || "",
    };
  },
  get templates() {
    return {
      paymentReminder: process.env.WA_TEMPLATE_PAYMENT_REMINDER || "payment_reminder",
      classReminder: process.env.WA_TEMPLATE_CLASS_REMINDER || "class_reminder",
      enrollmentConfirm: process.env.WA_TEMPLATE_ENROLLMENT_CONFIRM || "enrollment_confirm",
      language: process.env.WA_TEMPLATE_LANGUAGE || "en",
    };
  },
  get school() {
    return {
      counselorWhatsApp: process.env.SCHOOL_COUNSELOR_WHATSAPP || "",
      enquiryFormUrl: process.env.SCHOOL_ENQUIRY_FORM_URL || "https://school.example/enquiry",
      hinglishTemplateLanguage: process.env.SCHOOL_HINGLISH_TEMPLATE_LANG || "en",
      storageBucket: process.env.SUPABASE_STORAGE_BUCKET || "school-media",
      brochurePathOverride: process.env.SCHOOL_BROCHURE_PATH || "",
    };
  },
};
