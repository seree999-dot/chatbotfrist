import type { ChatSource } from "@/types/chat";

interface TopicRule {
  keywords: string[];
  links: ChatSource[];
}

const CURATED_TOPIC_RULES: TopicRule[] = [
  {
    keywords: ["wifi", "wi-fi", "เน็ต", "อินเทอร์เน็ต", "network", "lan", "dns", "ip", "internet", "vpn", "หลุด", "เชื่อมต่อ"],
    links: [
      {
        title: "Microsoft Support: แก้ปัญหาการเชื่อมต่อ Wi-Fi และเครือข่าย",
        url: "https://support.microsoft.com/th-th/windows",
      },
      {
        title: "Apple Support: แก้ปัญหา Wi-Fi บน Mac / iPhone",
        url: "https://support.apple.com/th-th",
      },
    ],
  },
  {
    keywords: ["printer", "ปริ้น", "ปรินต์", "พิมพ์", "เครื่องพิมพ์", "print queue", "หมึก", "ไดรเวอร์"],
    links: [
      {
        title: "Microsoft Support: แก้ปัญหาเครื่องพิมพ์และ Print Queue",
        url: "https://support.microsoft.com/th-th/windows",
      },
    ],
  },
  {
    keywords: ["password", "รหัสผ่าน", "ลืมรหัส", "login", "ล็อกอิน", "เข้าสู่ระบบ", "บัญชี", "account", "otp", "2fa", "mfa"],
    links: [
      {
        title: "Google Account Help: กู้คืนบัญชีและรหัสผ่าน",
        url: "https://support.google.com/accounts",
      },
      {
        title: "Microsoft Account Help: รีเซ็ตรหัสผ่านและความปลอดภัยบัญชี",
        url: "https://support.microsoft.com/th-th/account-billing",
      },
    ],
  },
  {
    keywords: ["email", "อีเมล", "mail", "gmail", "outlook", "แนบไฟล์", "ส่งเมล", "google workspace", "microsoft 365", "office"],
    links: [
      {
        title: "Google Gmail Help: แก้ปัญหาการส่ง-รับอีเมล",
        url: "https://support.google.com/mail",
      },
      {
        title: "Microsoft Outlook & 365 Support",
        url: "https://support.microsoft.com/th-th/outlook",
      },
    ],
  },
  {
    keywords: ["chrome", "เบราว์เซอร์", "browser", "edge", "firefox", "safari", "แคช", "cache", "คุกกี้", "cookie"],
    links: [
      {
        title: "Google Chrome Help: แก้ปัญหาและล้างแคชเบราว์เซอร์",
        url: "https://support.google.com/chrome",
      },
    ],
  },
  {
    keywords: ["mac", "macos", "iphone", "ipad", "ios", "apple"],
    links: [
      {
        title: "Apple Support (ภาษาไทย): คู่มือแก้ปัญหาอย่างเป็นทางการ",
        url: "https://support.apple.com/th-th",
      },
    ],
  },
  {
    keywords: ["android", "แอนดรอยด์", "google", "drive", "docs", "sheets", "meet"],
    links: [
      {
        title: "Google Support: ศูนย์ช่วยเหลืออย่างเป็นทางการ",
        url: "https://support.google.com",
      },
    ],
  },
  {
    keywords: ["ช้า", "ค้าง", "slow", "freeze", "hang", "จอฟ้า", "bsod", "ram", "cpu", "disk", "hdd", "ssd", "อัปเดต", "update", "windows", "คอม"],
    links: [
      {
        title: "Microsoft Windows Support: ปรับปรุงประสิทธิภาพและแก้ปัญหา Windows",
        url: "https://support.microsoft.com/th-th/windows",
      },
      {
        title: "Microsoft Learn: เอกสารทางเทคนิคและการดูแลระบบ",
        url: "https://learn.microsoft.com/th-th/",
      },
    ],
  },
  {
    keywords: ["ไวรัส", "virus", "malware", "มัลแวร์", "phishing", "แฮ็ก", "hack", "สแกน", "ความปลอดภัย", "security", "ransomware"],
    links: [
      {
        title: "Microsoft Security Help: ป้องกันไวรัสและภัยคุกคาม",
        url: "https://support.microsoft.com/th-th/security",
      },
      {
        title: "Google Safety Center: ความปลอดภัยบัญชีและออนไลน์",
        url: "https://support.google.com/accounts",
      },
    ],
  },
];

/**
 * Builds verified official IT support links + a direct Google Search link
 * for the user's question when Gemini Google Search Grounding is unavailable
 * (e.g. free tier 429 RESOURCE_EXHAUSTED).
 */
export function buildFallbackSources(userQuestion: string, replyText: string): ChatSource[] {
  const combined = `${userQuestion} ${replyText}`.toLowerCase();
  const seen = new Set<string>();
  const sources: ChatSource[] = [];

  const pushUnique = (source: ChatSource) => {
    if (seen.has(source.url)) return;
    seen.add(source.url);
    sources.push(source);
  };

  for (const rule of CURATED_TOPIC_RULES) {
    if (rule.keywords.some((kw) => combined.includes(kw))) {
      for (const link of rule.links) {
        pushUnique(link);
        if (sources.length >= 3) break;
      }
    }
    if (sources.length >= 3) break;
  }

  // Always include at least one official IT help hub if no specific keyword matched.
  if (sources.length === 0) {
    pushUnique({
      title: "Microsoft Support (ภาษาไทย)",
      url: "https://support.microsoft.com/th-th",
    });
    pushUnique({
      title: "Google Help Center",
      url: "https://support.google.com",
    });
  }

  // Include a direct Google Search link tailored to the user's exact question.
  const cleanQuery = userQuestion.replace(/\s+/g, " ").trim().slice(0, 120);
  if (cleanQuery) {
    const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(cleanQuery)}`;
    pushUnique({
      title: `ค้นหาเพิ่มเติมบน Google: "${cleanQuery.slice(0, 42)}${cleanQuery.length > 42 ? "…" : ""}"`,
      url: searchUrl,
    });
  }

  return sources.slice(0, 4);
}
