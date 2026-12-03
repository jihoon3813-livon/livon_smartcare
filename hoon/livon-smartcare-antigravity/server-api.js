const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const IS_VERCEL = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const LOCAL_DATA_DIR = path.join(__dirname, "data");
const REPO_ROOT = path.resolve(__dirname, "../..");
const STORE_PATH = IS_VERCEL
  ? path.join("/tmp", "livon-cms-store.json")
  : path.join(LOCAL_DATA_DIR, "cms-store.json");

function loadLocalEnvFiles() {
  if (IS_VERCEL) return;
  for (const filename of [".env.local", ".env"]) {
    const filePath = path.join(REPO_ROOT, filename);
    if (!fs.existsSync(filePath)) continue;
    try {
      const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("#")) continue;
        const eqIdx = trimmed.indexOf("=");
        if (eqIdx === -1) continue;
        const key = trimmed.slice(0, eqIdx).trim();
        let val = trimmed.slice(eqIdx + 1).trim();
        if ((val.startsWith("\"") && val.endsWith("\"")) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        if (key && process.env[key] === undefined) {
          process.env[key] = val;
        }
      }
    } catch (err) {
      console.warn(`Failed to load ${filename}:`, err.message);
    }
  }
}

loadLocalEnvFiles();

function getConvexUrl() {
  const raw = process.env.CONVEX_URL || process.env.NEXT_PUBLIC_CONVEX_URL || process.env.VITE_CONVEX_URL || "";
  return raw.trim().replace(/\/+$/, "");
}

let convexSeeded = false;
let convexSeedPromise = null;

async function convexCall(kind, fnPath, args = {}) {
  const baseUrl = getConvexUrl();
  if (!baseUrl) {
    throw new Error("CONVEX_URL is not configured");
  }
  const res = await fetch(`${baseUrl}/api/${kind}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path: fnPath, args, format: "json" })
  });
  const data = await res.json();
  if (!res.ok || data.status !== "success") {
    throw new Error(data.errorMessage || data.message || `Convex ${kind} failed (${res.status})`);
  }
  return data.value;
}

const convexQuery = (fnPath, args) => convexCall("query", fnPath, args);
const convexMutation = (fnPath, args) => convexCall("mutation", fnPath, args);

async function ensureConvexSeeded() {
  if (convexSeeded) return;
  if (!convexSeedPromise) {
    convexSeedPromise = (async () => {
      const initialized = await convexQuery("cms:isInitialized", {});
      if (!initialized) {
        const initial = getDefaultStore();
        await convexMutation("cms:seedIfEmpty", initial);
      }
      convexSeeded = true;
    })().finally(() => {
      convexSeedPromise = null;
    });
  }
  await convexSeedPromise;
}

function formatKstDate(dateObj) {
  const kst = new Date(dateObj.getTime() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 10);
}

function formatKstHour(dateObj) {
  const kst = new Date(dateObj.getTime() + 9 * 60 * 60 * 1000);
  return kst.getUTCHours();
}

function buildSeedVisits() {
  const now = new Date();
  const samples = [
    { daysAgo: 6, hour: 9, ip: "211.234.118.42", channel: "naver", referrer: "https://search.naver.com/search.naver?query=부모님돌봄서비스", domain: "search.naver.com", utmSource: "naver", utmMedium: "cpc", utmCampaign: "senior_care", device: "Mobile", os: "Android", browser: "Naver App", screen: "384x854", landingSlug: "main", landingName: "메인 홈페이지", converted: true, telClicked: false },
    { daysAgo: 6, hour: 11, ip: "175.223.44.19", channel: "google", referrer: "https://www.google.com/", domain: "google.com", utmSource: "google", utmMedium: "organic", utmCampaign: "", device: "Desktop", os: "Windows", browser: "Chrome", screen: "1920x1080", landingSlug: "main", landingName: "메인 홈페이지", converted: false, telClicked: false },
    { daysAgo: 6, hour: 15, ip: "223.38.91.105", channel: "kakao", referrer: "https://talk.kakao.com/", domain: "talk.kakao.com", utmSource: "kakao", utmMedium: "share", utmCampaign: "family_share", device: "Mobile", os: "iOS", browser: "KakaoTalk", screen: "390x844", landingSlug: "family-promo", landingName: "가족 안심 캠페인 복제 랜딩", converted: false, telClicked: true },
    { daysAgo: 5, hour: 10, ip: "59.14.202.88", channel: "naver", referrer: "https://blog.naver.com/care_review/22349182", domain: "blog.naver.com", utmSource: "naver_blog", utmMedium: "referral", utmCampaign: "review", device: "Mobile", os: "iOS", browser: "Safari", screen: "393x852", landingSlug: "main", landingName: "메인 홈페이지", converted: true, telClicked: false },
    { daysAgo: 5, hour: 13, ip: "121.162.55.201", channel: "direct", referrer: "", domain: "(직접 유입)", utmSource: "", utmMedium: "", utmCampaign: "", device: "Desktop", os: "Windows", browser: "Edge", screen: "2560x1440", landingSlug: "main", landingName: "메인 홈페이지", converted: false, telClicked: false },
    { daysAgo: 5, hour: 20, ip: "118.235.12.77", channel: "social", referrer: "https://l.instagram.com/", domain: "instagram.com", utmSource: "instagram", utmMedium: "paid_social", utmCampaign: "ai_sleep", device: "Mobile", os: "iOS", browser: "Safari", screen: "430x932", landingSlug: "family-promo", landingName: "가족 안심 캠페인 복제 랜딩", converted: false, telClicked: false },
    { daysAgo: 4, hour: 9, ip: "220.85.134.16", channel: "naver", referrer: "https://m.search.naver.com/search.naver?query=독거노인응급호출기", domain: "m.search.naver.com", utmSource: "naver", utmMedium: "cpc", utmCampaign: "emergency_call", device: "Mobile", os: "Android", browser: "Samsung", screen: "360x800", landingSlug: "main", landingName: "메인 홈페이지", converted: false, telClicked: true },
    { daysAgo: 4, hour: 14, ip: "14.36.189.240", channel: "google", referrer: "https://www.google.co.kr/", domain: "google.co.kr", utmSource: "google", utmMedium: "cpc", utmCampaign: "brand_search", device: "Desktop", os: "macOS", browser: "Chrome", screen: "1728x1117", landingSlug: "main", landingName: "메인 홈페이지", converted: true, telClicked: false },
    { daysAgo: 4, hour: 18, ip: "110.70.52.133", channel: "kakao", referrer: "https://pf.kakao.com/", domain: "pf.kakao.com", utmSource: "kakao", utmMedium: "message", utmCampaign: "monthly_55000", device: "Mobile", os: "Android", browser: "KakaoTalk", screen: "412x915", landingSlug: "family-promo", landingName: "가족 안심 캠페인 복제 랜딩", converted: true, telClicked: false },
    { daysAgo: 3, hour: 11, ip: "218.146.29.61", channel: "naver", referrer: "https://search.naver.com/search.naver?query=리본스마트케어", domain: "search.naver.com", utmSource: "naver", utmMedium: "brand", utmCampaign: "brand_kw", device: "Desktop", os: "Windows", browser: "Chrome", screen: "1920x1080", landingSlug: "main", landingName: "메인 홈페이지", converted: false, telClicked: false },
    { daysAgo: 3, hour: 16, ip: "182.219.88.45", channel: "referral", referrer: "https://cafe.naver.com/seniorhealth", domain: "cafe.naver.com", utmSource: "", utmMedium: "", utmCampaign: "", device: "Mobile", os: "Android", browser: "Chrome", screen: "384x854", landingSlug: "main", landingName: "메인 홈페이지", converted: false, telClicked: false },
    { daysAgo: 3, hour: 21, ip: "211.36.140.92", channel: "social", referrer: "https://m.youtube.com/", domain: "youtube.com", utmSource: "youtube", utmMedium: "video", utmCampaign: "rescue_story", device: "Tablet", os: "iOS", browser: "Safari", screen: "820x1180", landingSlug: "main", landingName: "메인 홈페이지", converted: false, telClicked: false },
    { daysAgo: 2, hour: 10, ip: "112.171.64.198", channel: "naver", referrer: "https://m.search.naver.com/search.naver?query=부모님안부확인서비스", domain: "m.search.naver.com", utmSource: "naver", utmMedium: "cpc", utmCampaign: "senior_care", device: "Mobile", os: "iOS", browser: "Naver App", screen: "390x844", landingSlug: "main", landingName: "메인 홈페이지", converted: true, telClicked: true },
    { daysAgo: 2, hour: 12, ip: "106.101.3.84", channel: "direct", referrer: "", domain: "(직접 유입)", utmSource: "", utmMedium: "", utmCampaign: "", device: "Mobile", os: "Android", browser: "Samsung", screen: "360x780", landingSlug: "main", landingName: "메인 홈페이지", converted: false, telClicked: false },
    { daysAgo: 2, hour: 19, ip: "61.74.119.30", channel: "google", referrer: "https://www.google.com/", domain: "google.com", utmSource: "google", utmMedium: "cpc", utmCampaign: "ai_care", device: "Desktop", os: "Windows", browser: "Chrome", screen: "1920x1080", landingSlug: "family-promo", landingName: "가족 안심 캠페인 복제 랜딩", converted: false, telClicked: false },
    { daysAgo: 1, hour: 9, ip: "125.132.77.14", channel: "naver", referrer: "https://search.naver.com/search.naver?query=치매부모님돌봄기기", domain: "search.naver.com", utmSource: "naver", utmMedium: "cpc", utmCampaign: "senior_care", device: "Desktop", os: "Windows", browser: "Chrome", screen: "1920x1080", landingSlug: "main", landingName: "메인 홈페이지", converted: true, telClicked: false },
    { daysAgo: 1, hour: 14, ip: "223.62.174.59", channel: "kakao", referrer: "https://talk.kakao.com/", domain: "talk.kakao.com", utmSource: "kakao", utmMedium: "share", utmCampaign: "family_share", device: "Mobile", os: "iOS", browser: "KakaoTalk", screen: "393x852", landingSlug: "family-promo", landingName: "가족 안심 캠페인 복제 랜딩", converted: false, telClicked: true },
    { daysAgo: 1, hour: 17, ip: "175.198.21.109", channel: "social", referrer: "https://www.facebook.com/", domain: "facebook.com", utmSource: "facebook", utmMedium: "paid_social", utmCampaign: "monthly_55000", device: "Mobile", os: "Android", browser: "Chrome", screen: "412x915", landingSlug: "family-promo", landingName: "가족 안심 캠페인 복제 랜딩", converted: true, telClicked: false },
    { daysAgo: 0, hour: 8, ip: "211.246.80.112", channel: "naver", referrer: "https://m.search.naver.com/search.naver?query=리본스마트케어가격", domain: "m.search.naver.com", utmSource: "naver", utmMedium: "organic", utmCampaign: "", device: "Mobile", os: "iOS", browser: "Safari", screen: "390x844", landingSlug: "main", landingName: "메인 홈페이지", converted: true, telClicked: false },
    { daysAgo: 0, hour: 9, ip: "58.123.45.210", channel: "direct", referrer: "", domain: "(직접 유입)", utmSource: "", utmMedium: "", utmCampaign: "", device: "Desktop", os: "Windows", browser: "Chrome", screen: "1920x1080", landingSlug: "main", landingName: "메인 홈페이지", converted: false, telClicked: false }
  ];

  return samples.map((item, idx) => {
    const dt = new Date(now.getTime() - item.daysAgo * 86400000);
    dt.setHours(item.hour, (idx * 7) % 60, (idx * 13) % 60, 0);
    return {
      id: "v-seed-" + (idx + 1),
      timestamp: dt.toISOString(),
      date: formatKstDate(dt),
      hour: item.hour,
      ip: item.ip,
      sessionId: "sess-seed-" + (idx + 1),
      landingSlug: item.landingSlug,
      landingName: item.landingName,
      path: item.landingSlug === "main" ? "/" : "/l/" + item.landingSlug,
      referrer: item.referrer,
      referrerDomain: item.domain,
      channel: item.channel,
      utmSource: item.utmSource,
      utmMedium: item.utmMedium,
      utmCampaign: item.utmCampaign,
      device: item.device,
      os: item.os,
      browser: item.browser,
      screen: item.screen,
      converted: item.converted,
      telClicked: item.telClicked,
      isSample: true
    };
  });
}

function buildSeedConsults() {
  const now = Date.now();
  return [
    {
      id: "CS-20261203-006",
      name: "김서연",
      phone: "010-8421-3910",
      region: "서울 송파구 잠실동",
      memo: "혼자 계신 81세 어머니 댁 설치 희망합니다. 낮에는 거실에 주로 계시고 밤에 화장실을 자주 가세요.",
      status: "new",
      assignee: "미배정",
      adminNote: "",
      landingSlug: "main",
      landingName: "메인 홈페이지",
      channel: "naver",
      referrer: "https://m.search.naver.com/search.naver?query=리본스마트케어가격",
      ip: "211.246.80.112",
      device: "Mobile",
      createdAt: new Date(now - 1 * 3600000).toISOString(),
      updatedAt: new Date(now - 1 * 3600000).toISOString(),
      history: [{ at: new Date(now - 1 * 3600000).toISOString(), status: "new", note: "웹사이트 온라인 상담 신규 접수" }]
    },
    {
      id: "CS-20261202-005",
      name: "박정훈",
      phone: "010-3392-7741",
      region: "경기 성남시 분당구",
      memo: "집에 인터넷 와이파이가 없는데 LTE 개통 포함 조건과 주말 설치 가능 여부 문의드립니다.",
      status: "pending",
      assignee: "이민지 매니저",
      adminNote: "1차 통화 부재중. 오후 4시 이후 재연락 요청 문자 발송 완료.",
      landingSlug: "family-promo",
      landingName: "가족 안심 캠페인 복제 랜딩",
      channel: "social",
      referrer: "https://www.facebook.com/",
      ip: "175.198.21.109",
      device: "Mobile",
      createdAt: new Date(now - 20 * 3600000).toISOString(),
      updatedAt: new Date(now - 18 * 3600000).toISOString(),
      history: [
        { at: new Date(now - 20 * 3600000).toISOString(), status: "new", note: "복제 랜딩페이지 상담 접수" },
        { at: new Date(now - 18 * 3600000).toISOString(), status: "pending", note: "1차 부재중으로 상담대기 전환" }
      ]
    },
    {
      id: "CS-20261202-004",
      name: "최윤숙",
      phone: "010-9104-5582",
      region: "충북 청주시 흥덕구",
      memo: "아버지 당뇨·혈압 관리 중이라 측정기 연동 기능을 자세히 듣고 싶습니다.",
      status: "in_progress",
      assignee: "김태호 팀장",
      adminNote: "LTE 수신 양호 지역 확인 완료. 형제분들과 상의 후 내일 오전 해피콜 예정.",
      landingSlug: "main",
      landingName: "메인 홈페이지",
      channel: "naver",
      referrer: "https://search.naver.com/search.naver?query=치매부모님돌봄기기",
      ip: "125.132.77.14",
      device: "Desktop",
      createdAt: new Date(now - 26 * 3600000).toISOString(),
      updatedAt: new Date(now - 22 * 3600000).toISOString(),
      history: [
        { at: new Date(now - 26 * 3600000).toISOString(), status: "new", note: "웹사이트 온라인 상담 신규 접수" },
        { at: new Date(now - 22 * 3600000).toISOString(), status: "in_progress", note: "요금 및 건강측정기 3종 연동 안내 진행" }
      ]
    },
    {
      id: "CS-20261201-003",
      name: "정현우",
      phone: "010-5518-1290",
      region: "경기 하남시 미사강변동로",
      memo: "부모님 두 분 거주하시는 32평 아파트입니다. 안방·화장실·거실 동선 설계 부탁드립니다.",
      status: "scheduled",
      assignee: "김태호 팀장",
      adminNote: "12월 6일(토) 오전 10:30 방문 설치 확정. 기사 배정 완료.",
      landingSlug: "main",
      landingName: "메인 홈페이지",
      channel: "naver",
      referrer: "https://m.search.naver.com/",
      ip: "112.171.64.198",
      device: "Mobile",
      createdAt: new Date(now - 49 * 3600000).toISOString(),
      updatedAt: new Date(now - 30 * 3600000).toISOString(),
      history: [
        { at: new Date(now - 49 * 3600000).toISOString(), status: "new", note: "웹사이트 온라인 상담 신규 접수" },
        { at: new Date(now - 30 * 3600000).toISOString(), status: "scheduled", note: "36개월 약정 월 55,000원 계약 및 방문일 확정" }
      ]
    },
    {
      id: "CS-20261129-002",
      name: "한미경",
      phone: "010-6280-4417",
      region: "대전 서구 둔산동",
      memo: "어머니 낙상 경험이 있으셔서 응급호출기랑 욕실 감지기 중요합니다.",
      status: "completed",
      assignee: "이민지 매니저",
      adminNote: "8종 11대 전체 설치 및 자녀 3분 패밀리 앱 초대/연동 완료.",
      landingSlug: "family-promo",
      landingName: "가족 안심 캠페인 복제 랜딩",
      channel: "kakao",
      referrer: "https://pf.kakao.com/",
      ip: "110.70.52.133",
      device: "Mobile",
      createdAt: new Date(now - 96 * 3600000).toISOString(),
      updatedAt: new Date(now - 72 * 3600000).toISOString(),
      history: [
        { at: new Date(now - 96 * 3600000).toISOString(), status: "new", note: "카카오 캠페인 랜딩 접수" },
        { at: new Date(now - 72 * 3600000).toISOString(), status: "completed", note: "현장 설치 및 보호자 앱 개통 완료" }
      ]
    },
    {
      id: "CS-20261128-001",
      name: "오승철",
      phone: "010-2049-8821",
      region: "부산 해운대구 우동",
      memo: "단기 3개월 대여도 가능한지 문의합니다.",
      status: "canceled",
      assignee: "이민지 매니저",
      adminNote: "단기 렌탈 미운영 안내 후 고객 요청으로 상담 보류 처리.",
      landingSlug: "main",
      landingName: "메인 홈페이지",
      channel: "google",
      referrer: "https://www.google.co.kr/",
      ip: "14.36.189.240",
      device: "Desktop",
      createdAt: new Date(now - 120 * 3600000).toISOString(),
      updatedAt: new Date(now - 115 * 3600000).toISOString(),
      history: [
        { at: new Date(now - 120 * 3600000).toISOString(), status: "new", note: "웹사이트 온라인 상담 신규 접수" },
        { at: new Date(now - 115 * 3600000).toISOString(), status: "canceled", note: "단기 대여 불가 안내 후 보류" }
      ]
    }
  ];
}

function getDefaultHeroConfig() {
  return {
    autoplay: true,
    intervalSec: 6,
    slides: [
      {
        id: "slide-1",
        enabled: true,
        eyebrow: "부모님 댁에서 온 생활 알림",
        title: "오늘도, <em>안부</em>가<br>도착했어요.",
        ctaText: "우리 집 설치 상담",
        ctaAction: "modal:consult",
        bgGradient: "linear-gradient(112deg,#b7b1e7 0%,#cda6d4 44%,#ec95b6 81%,#ec94b2 100%)",
        personImg: "assets/story/cover-person.webp",
        deviceImg: "assets/story/vision-cut.webp",
        caption: "케어비전 실물 · 인물 연출"
      },
      {
        id: "slide-2",
        enabled: true,
        eyebrow: "Care in Advance · 선제적 AI 돌봄",
        title: "위급한 순간 전,<br><em>AI</em>가 먼저 살펴요.",
        ctaText: "AI 돌봄 살펴보기",
        ctaAction: "#ai-care",
        bgGradient: "linear-gradient(112deg,#9ec4e8 0%,#b8b5ea 45%,#e59ec0 100%)",
        personImg: "assets/story/cover-person.webp",
        deviceImg: "assets/story/vision-cut.webp",
        caption: "비접촉 수면·낙상 분석 · 24시간 119 연계"
      },
      {
        id: "slide-3",
        enabled: true,
        eyebrow: "한시 프로모션 · 36개월 약정",
        title: "장비 8종 11대 모두<br><em>월 55,000원</em>으로.",
        ctaText: "프로모션 요금 보기",
        ctaAction: "modal:pricing",
        bgGradient: "linear-gradient(112deg,#ecc8a6 0%,#e7a8ba 48%,#ce9dc9 100%)",
        personImg: "assets/story/cover-person.webp",
        deviceImg: "assets/story/vision-cut.webp",
        caption: "기본 LTE 통신료 포함 · 3년 완납 후 기기 소유"
      }
    ],
    sideCards: [
      {
        id: "side-1",
        label: "생활 알림 체험",
        title: "현관문이 열리면<br>어떤 알림이 올까요?",
        linkText: "알림 열어보기",
        href: "#alerts",
        scene: "door",
        bgColor: "#8adcde",
        textColor: "#273d40",
        img: "assets/family-phone.webp"
      },
      {
        id: "side-2",
        label: "공간별 설치",
        title: "우리 집에는<br>어디에 둘까요?",
        linkText: "집 둘러보기",
        href: "#rooms",
        scene: "",
        bgColor: "#e3ddff",
        textColor: "#4e3a56",
        img: "assets/family-house.webp"
      }
    ],
    strip: {
      enabled: true,
      mainText: "장비 <b>8종 11대</b>와 기본 LTE 통신료까지",
      priceBadge: "월 55,000원",
      subText: "한시 프로모션 · 36개월 약정",
      href: "#plans"
    }
  };
}

function getDefaultStore() {
  const defaultHero = getDefaultHeroConfig();
  const clonedHero = JSON.parse(JSON.stringify(defaultHero));
  clonedHero.slides[0].eyebrow = "가족 안심 특별 프로모션";
  clonedHero.slides[0].title = "떨어져 지내도,<br><em>매일 안심</em>되도록.";
  clonedHero.slides[0].ctaText = "프로모션 설치 상담 신청";

  return {
    adminAuth: {
      passwordHash: crypto.createHash("sha256").update("admin1234").digest("hex"),
      updatedAt: "2026-12-03T00:00:00.000Z"
    },
    siteConfig: {
      updatedAt: "2026-12-03T00:00:00.000Z",
      topBar: {
        enabled: true,
        badge: "한시 프로모션",
        text: "돌봄 장비 8종 11대 + 기본 LTE 통신료 포함 월 55,000원 특별 혜택 진행 중",
        ctaText: "혜택 확인하기 →",
        ctaAction: "#plans",
        bgColor: "#3e2723",
        textColor: "#fff8f4",
        badgeBgColor: "#e85e85",
        badgeTextColor: "#ffffff",
        dismissible: true
      },
      hero: defaultHero,
      popups: [
        {
          id: "popup-promo-1",
          enabled: true,
          badge: "특별 할인 프로모션",
          title: "우리 부모님 댁 안심 돌봄\n월 22,000원 할인 혜택",
          body: "케어비전·활동감지기·응급호출기·건강측정기 8종 11대 풀패키지와 기본 LTE 통신료까지!\n36개월 약정 시 총 792,000원 절약 혜택을 지금 상담으로 확인해 보세요.",
          imageUrl: "assets/ai-sleep-care.jpg",
          ctaText: "무료 설치 상담 신청하기",
          ctaAction: "modal:consult",
          position: "center",
          width: 400,
          startDate: "2026-01-01",
          endDate: "2027-12-31",
          showOncePerDay: true
        },
        {
          id: "popup-guide-2",
          enabled: false,
          badge: "설치 안내",
          title: "집에 와이파이가 없어도\n바로 설치할 수 있어요",
          body: "케어비전 본체에 기본 LTE 통신이 내장되어 있어 인터넷 회선이 없는 부모님 댁에도 설치 기사님이 방문해 바로 연결해 드립니다.",
          imageUrl: "assets/family-video-call.jpg",
          ctaText: "설치 공간 둘러보기",
          ctaAction: "#rooms",
          position: "center",
          width: 400,
          startDate: "2026-01-01",
          endDate: "2027-12-31",
          showOncePerDay: true
        }
      ],
      footer: {
        brandName: "리본스마트케어",
        brandSlogan: "부모님의 평온한 일상과 가족의 안심을 잇는 선제적 AI 시니어 스마트 돌봄 서비스",
        companyName: "주식회사 하이디어솔루션즈",
        serviceBrand: "리본스마트케어 (LIVON SmartCare)",
        ceo: "김영훈",
        bizNumber: "215-87-94120",
        telecomNumber: "제2024-서울강남-04821호",
        address: "서울특별시 강남구 테헤란로 419, 리본스마트케어센터 8층",
        email: "care@livonsmartcare.co.kr",
        privacyOfficer: "개인정보보호책임자 박지훈 (privacy@livonsmartcare.co.kr)",
        phone: "1600-7835",
        hours: "평일 09:00 ~ 18:00 (점심 12:00 ~ 13:00 · 주말 및 공휴일 휴무)",
        emergencyNote: "응급호출 및 AI 이상징후 119 연계 관제 모니터링은 365일 24시간 연중무휴 운영됩니다.",
        certBadges: [
          "산업통상자원부 신제품(NEP) 인증",
          "조달청 혁신제품 공식 지정",
          "산업융합 혁신품목 선정"
        ],
        snsLinks: [
          { label: "네이버 공식 블로그", url: "https://blog.naver.com", enabled: true },
          { label: "유튜브 채널", url: "https://www.youtube.com", enabled: true },
          { label: "온라인 설치 상담", url: "#contact", enabled: true }
        ],
        copyright: "© 2026 HIDEA SOLUTIONS Co., Ltd. LIVON SMARTCARE. All rights reserved.",
        showAdminShortcut: true,
        adminShortcutLabel: "어드민 바로가기",
        termsText: "제1조(목적)\n본 약관은 주식회사 하이디어솔루션즈(이하 '회사')가 제공하는 리본스마트케어 기기 구독 및 시니어 안심 돌봄 서비스의 이용조건과 절차, 회사와 이용자의 권리·의무 및 책임사항을 규정함을 목적으로 합니다.\n\n제2조(서비스 내용)\n1. 회사는 케어비전, 활동량 감지기, 출입문 감지기, 화재감지기, 응급호출기 및 연동 건강측정기 등 약정된 장비 구성과 기본 LTE 통신 기반 알림 서비스를 제공합니다.\n2. 기본 약정 기간은 36개월이며, 완납 후 기기 소유권은 고객에게 이전됩니다.\n\n제3조(청약철회 및 중도해지)\n설치 후 약정 기간 내 중도 해지 시 할인 장비료 기준 잔여 약정 개월 수 및 회차별 요율에 따른 위약금이 발생할 수 있으며 상세 기준은 계약서 약관을 따릅니다.",
        privacyText: "1. 수집하는 개인정보 항목\n- 필수항목: 신청자 성명, 연락처(휴대전화번호), 설치 희망 지역\n- 선택항목: 어르신 생활 패턴 및 기타 상담 문의사항, 접속 IP 및 서비스 이용기록\n\n2. 개인정보의 수집 및 이용목적\n- 리본스마트케어 설치 가능 여부 및 LTE 수신 환경 확인\n- 요금제·프로모션 상담 안내 및 방문 설치 일정 조율\n- 서비스 품질 개선 및 접속 통계 분석\n\n3. 보유 및 이용기간\n- 상담 신청일로부터 1년 보관 후 지체 없이 파기하며, 정보주체의 삭제 요청 시 즉시 파기합니다. 단, 관계 법령에 따라 보존할 필요가 있는 경우 해당 법령에서 정한 기간 동안 보관합니다."
      }
    },
    landings: [
      {
        id: "lp-family-promo",
        slug: "family-promo",
        name: "가족 안심 캠페인 복제 랜딩",
        status: "active",
        memo: "카카오·SNS 공유 및 가족 상담 유도용 캠페인 랜딩페이지",
        createdAt: "2026-11-28T09:00:00.000Z",
        updatedAt: "2026-12-02T09:00:00.000Z",
        overrides: {
          pageTitle: "리본스마트케어 | 가족 안심 특별 프로모션",
          headCtaText: "프로모션 상담 신청",
          consultHeadline: "부모님 댁 맞춤 설치,\n특별 혜택으로 지금 시작해 보세요.",
          phoneOverride: "1600-7835",
          topBar: {
            enabled: true,
            badge: "가족 캠페인 전용",
            text: "최대 8명 가족 앱 무료 공유 + 월 55,000원 한시 프로모션 적용 랜딩입니다",
            ctaText: "무료 상담 예약 →",
            ctaAction: "modal:consult",
            bgColor: "#5b2c46",
            textColor: "#ffffff",
            badgeBgColor: "#ff9ebb",
            badgeTextColor: "#3a1829",
            dismissible: true
          },
          hero: clonedHero
        }
      }
    ],
    consults: buildSeedConsults(),
    visits: buildSeedVisits()
  };
}

function readStore() {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, "utf8");
      const parsed = JSON.parse(raw);
      if (parsed && parsed.siteConfig) return parsed;
    }
  } catch (err) {
    console.error("Failed to read store, initializing default:", err.message);
  }
  const initial = getDefaultStore();
  writeStore(initial);
  return initial;
}

function writeStore(store) {
  try {
    const dir = path.dirname(STORE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), "utf8");
  } catch (err) {
    console.error("Failed to write store:", err.message);
  }
}

function hashPassword(pw) {
  return crypto.createHash("sha256").update(String(pw || "")).digest("hex");
}

function getClientIp(req) {
  const xff = req.headers["x-forwarded-for"];
  if (xff) {
    const first = String(xff).split(",")[0].trim();
    if (first) return first.replace(/^::ffff:/, "");
  }
  const realIp = req.headers["x-real-ip"] || req.headers["cf-connecting-ip"];
  if (realIp) return String(realIp).trim().replace(/^::ffff:/, "");
  const remote = (req.socket && req.socket.remoteAddress) || "127.0.0.1";
  const cleaned = String(remote).replace(/^::ffff:/, "");
  return cleaned === "::1" ? "127.0.0.1" : cleaned;
}

function classifyChannel(referrer, utmSource, utmMedium) {
  const src = String(utmSource || "").toLowerCase();
  const med = String(utmMedium || "").toLowerCase();
  const ref = String(referrer || "").toLowerCase();

  if (src.includes("naver") || ref.includes("naver.com")) return "naver";
  if (src.includes("google") || ref.includes("google.")) return "google";
  if (src.includes("kakao") || src.includes("daum") || ref.includes("kakao.com") || ref.includes("daum.net")) return "kakao";
  if (
    src.includes("instagram") ||
    src.includes("facebook") ||
    src.includes("meta") ||
    src.includes("youtube") ||
    src.includes("tiktok") ||
    med.includes("social") ||
    ref.includes("instagram.com") ||
    ref.includes("facebook.com") ||
    ref.includes("youtube.com") ||
    ref.includes("youtu.be")
  ) {
    return "social";
  }
  if (!ref && !src) return "direct";
  return "referral";
}

function parseReferrerDomain(referrer) {
  if (!referrer) return "(직접 유입)";
  try {
    const u = new URL(referrer);
    return u.hostname.replace(/^www\./, "") || "(직접 유입)";
  } catch {
    return String(referrer).slice(0, 60);
  }
}

function detectUserAgent(uaString) {
  const ua = String(uaString || "");
  let device = "Desktop";
  if (/ipad|tablet|playbook|silk/i.test(ua) || (/android/i.test(ua) && !/mobile/i.test(ua))) {
    device = "Tablet";
  } else if (/mobi|iphone|ipod|android/i.test(ua)) {
    device = "Mobile";
  }

  let os = "기타";
  if (/windows nt/i.test(ua)) os = "Windows";
  else if (/iphone|ipad|ipod/i.test(ua)) os = "iOS";
  else if (/android/i.test(ua)) os = "Android";
  else if (/mac os x|macintosh/i.test(ua)) os = "macOS";
  else if (/linux/i.test(ua)) os = "Linux";

  let browser = "기타";
  if (/kakaotalk/i.test(ua)) browser = "KakaoTalk";
  else if (/naver\(/i.test(ua) || /whale/i.test(ua)) browser = /whale/i.test(ua) ? "Whale" : "Naver App";
  else if (/samsungbrowser/i.test(ua)) browser = "Samsung";
  else if (/edg\//i.test(ua)) browser = "Edge";
  else if (/chrome\//i.test(ua) && !/edg\//i.test(ua)) browser = "Chrome";
  else if (/safari\//i.test(ua) && !/chrome\//i.test(ua)) browser = "Safari";

  return { device, os, browser };
}

function parseJsonBody(req) {
  return new Promise((resolve, reject) => {
    if (req.body && typeof req.body === "object") {
      resolve(req.body);
      return;
    }
    if (typeof req.body === "string") {
      try {
        resolve(req.body ? JSON.parse(req.body) : {});
      } catch (e) {
        reject(e);
      }
      return;
    }
    let raw = "";
    req.on("data", chunk => {
      raw += chunk;
      if (raw.length > 6 * 1024 * 1024) {
        reject(new Error("Payload too large"));
      }
    });
    req.on("end", () => {
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch (e) {
        reject(e);
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  res.end(body);
}

function checkAuthHeader(req, store) {
  const token = req.headers["x-admin-token"] || "";
  if (!token) return false;
  return token === store.adminAuth.passwordHash;
}

function generateConsultId(store) {
  const datePart = formatKstDate(new Date()).replace(/-/g, "");
  const seq = String((store.consults ? store.consults.length : 0) + 1).padStart(3, "0");
  return `CS-${datePart}-${seq}`;
}

function sanitizeSlug(raw) {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function buildVisitRecord(body, req, matchedLanding) {
  const ip = getClientIp(req);
  const uaInfo = detectUserAgent(req.headers["user-agent"] || body.userAgent || "");
  const sessionId = String(body.sessionId || "sess-" + Date.now());
  const now = new Date();
  const slug = String(body.landingSlug || "main").trim() || "main";
  const landingName = slug === "main"
    ? "메인 홈페이지"
    : (matchedLanding ? matchedLanding.name : slug);
  const referrer = String(body.referrer || "");
  const utmSource = String(body.utmSource || "");
  const utmMedium = String(body.utmMedium || "");
  const utmCampaign = String(body.utmCampaign || "");
  let referDomain = parseReferrerDomain(referrer);
  if (body.host && referDomain === String(body.host).replace(/^www\./, "").split(":")[0]) {
    referDomain = "(내부 이동)";
  }

  return {
    id: "v-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
    timestamp: now.toISOString(),
    date: formatKstDate(now),
    hour: formatKstHour(now),
    ip,
    sessionId,
    landingSlug: slug,
    landingName,
    path: String(body.path || "/"),
    referrer,
    referrerDomain: referDomain,
    channel: referDomain === "(내부 이동)" ? "direct" : classifyChannel(referrer, utmSource, utmMedium),
    utmSource,
    utmMedium,
    utmCampaign,
    device: uaInfo.device,
    os: uaInfo.os,
    browser: uaInfo.browser,
    screen: String(body.screen || ""),
    converted: false,
    telClicked: false,
    isSample: false
  };
}

function buildConsultRecord(body, req, id, matchedLanding) {
  const ip = getClientIp(req);
  const uaInfo = detectUserAgent(req.headers["user-agent"] || "");
  const slug = String(body.landingSlug || "main").trim() || "main";
  const landingName = slug === "main"
    ? "메인 홈페이지"
    : (matchedLanding ? matchedLanding.name : (body.landingName || slug));
  const referrer = String(body.referrer || "");
  const channel = classifyChannel(referrer, body.utmSource, body.utmMedium);
  const nowIso = new Date().toISOString();

  return {
    id,
    name: String(body.name || "").trim(),
    phone: String(body.phone || "").trim(),
    region: String(body.region || "").trim(),
    memo: String(body.memo || "").trim(),
    status: body.status || "new",
    assignee: body.assignee || "미배정",
    adminNote: body.adminNote || "",
    landingSlug: slug,
    landingName,
    channel,
    referrer,
    ip,
    device: uaInfo.device,
    createdAt: nowIso,
    updatedAt: nowIso,
    history: [
      {
        at: nowIso,
        status: body.status || "new",
        note: body.isAdminManual ? "어드민 수동 상담 등록" : `온라인 상담 접수 (${landingName})`
      }
    ]
  };
}

function buildBaseOverrides(name, slug, siteConfig, sourceLanding) {
  if (sourceLanding && sourceLanding.overrides) {
    return JSON.parse(JSON.stringify(sourceLanding.overrides));
  }
  return {
    pageTitle: `리본스마트케어 | ${name || slug}`,
    headCtaText: "설치 상담",
    consultHeadline: "우리 부모님 댁에는\n어디에 두면 좋을까요?",
    phoneOverride: (siteConfig && siteConfig.footer && siteConfig.footer.phone) || "1600-7835",
    topBar: JSON.parse(JSON.stringify(siteConfig.topBar)),
    hero: JSON.parse(JSON.stringify(siteConfig.hero))
  };
}

async function handleConvexApiRequest(req, res, parsedUrl, pathname, method) {
  try {
    await ensureConvexSeeded();

    if (pathname === "/api/bootstrap" && method === "GET") {
      const slug = (parsedUrl.searchParams.get("lp") || "").trim();
      const data = await convexQuery("cms:getBootstrap", { slug });
      sendJson(res, 200, {
        ok: true,
        clientIp: getClientIp(req),
        siteConfig: data.siteConfig,
        landing: data.landing,
        landingsSummary: data.landingsSummary
      });
      return true;
    }

    if (pathname === "/api/track" && method === "POST") {
      const body = await parseJsonBody(req);
      const eventType = body.eventType || "pageview";
      const sessionId = String(body.sessionId || "sess-" + Date.now());

      if (eventType === "pageview") {
        const slug = String(body.landingSlug || "main").trim() || "main";
        const matchedLanding = slug !== "main"
          ? await convexQuery("cms:getLandingBySlug", { slug })
          : null;
        const visit = buildVisitRecord(body, req, matchedLanding);
        await convexMutation("cms:recordPageview", { visit });
        sendJson(res, 200, { ok: true, visitId: visit.id, ip: visit.ip });
        return true;
      }

      if (eventType === "tel_click" || eventType === "consult_submit") {
        await convexMutation("cms:markVisitEvent", { sessionId, eventType });
        sendJson(res, 200, { ok: true });
        return true;
      }

      sendJson(res, 200, { ok: true });
      return true;
    }

    if (pathname === "/api/consults" && method === "POST") {
      const body = await parseJsonBody(req);
      const name = String(body.name || "").trim();
      const phone = String(body.phone || "").trim();
      const region = String(body.region || "").trim();

      if (name.length < 2 || phone.length < 9 || region.length < 2) {
        sendJson(res, 400, { ok: false, error: "필수 입력 항목을 확인해 주세요." });
        return true;
      }

      const slug = String(body.landingSlug || "main").trim() || "main";
      const matchedLanding = slug !== "main"
        ? await convexQuery("cms:getLandingBySlug", { slug })
        : null;
      const datePart = formatKstDate(new Date()).replace(/-/g, "");
      const prefix = `CS-${datePart}-`;
      const seqNum = await convexQuery("cms:getNextConsultSeq", { prefix });
      const id = `${prefix}${String(seqNum).padStart(3, "0")}`;
      const consult = buildConsultRecord(body, req, id, matchedLanding);

      await convexMutation("cms:createConsult", {
        consult,
        sessionId: body.sessionId ? String(body.sessionId) : undefined
      });
      sendJson(res, 201, { ok: true, consult });
      return true;
    }

    if (pathname === "/api/auth/login" && method === "POST") {
      const body = await parseJsonBody(req);
      const hash = hashPassword(body.password || "");
      const adminAuth = await convexQuery("cms:getAdminAuth", {});
      if (!adminAuth || hash !== adminAuth.passwordHash) {
        sendJson(res, 401, { ok: false, error: "비밀번호가 일치하지 않습니다." });
        return true;
      }
      sendJson(res, 200, { ok: true, token: hash });
      return true;
    }

    const token = req.headers["x-admin-token"] || "";
    const adminAuth = await convexQuery("cms:getAdminAuth", {});
    if (!token || !adminAuth || token !== adminAuth.passwordHash) {
      sendJson(res, 401, { ok: false, error: "관리자 인증이 필요합니다." });
      return true;
    }

    if (pathname === "/api/auth/password" && method === "PUT") {
      const body = await parseJsonBody(req);
      const nextPw = String(body.newPassword || "").trim();
      if (nextPw.length < 4) {
        sendJson(res, 400, { ok: false, error: "새 비밀번호는 4자 이상 입력해 주세요." });
        return true;
      }
      const nextHash = hashPassword(nextPw);
      await convexMutation("cms:updateAdminPassword", {
        passwordHash: nextHash,
        updatedAt: new Date().toISOString()
      });
      sendJson(res, 200, { ok: true, token: nextHash });
      return true;
    }

    if (pathname === "/api/admin/state" && method === "GET") {
      const state = await convexQuery("cms:getAdminState", {});
      sendJson(res, 200, {
        ok: true,
        siteConfig: state.siteConfig,
        landings: state.landings || [],
        consults: state.consults || [],
        visits: state.visits || []
      });
      return true;
    }

    if (pathname === "/api/admin/config" && method === "PUT") {
      const body = await parseJsonBody(req);
      if (!body.siteConfig) {
        sendJson(res, 400, { ok: false, error: "설정 데이터가 없습니다." });
        return true;
      }
      const updated = await convexMutation("cms:updateSiteConfig", {
        siteConfig: body.siteConfig,
        updatedAt: new Date().toISOString()
      });
      sendJson(res, 200, { ok: true, siteConfig: updated });
      return true;
    }

    if (pathname === "/api/admin/landings" && method === "POST") {
      const body = await parseJsonBody(req);
      const rawSlug = sanitizeSlug(body.slug);
      if (!rawSlug || rawSlug === "main" || rawSlug === "admin") {
        sendJson(res, 400, { ok: false, error: "유효한 영문/숫자 슬러그(예: naver-ad)를 입력해 주세요." });
        return true;
      }

      const existing = await convexQuery("cms:getLandingBySlug", { slug: rawSlug });
      if (existing) {
        sendJson(res, 409, { ok: false, error: "이미 사용 중인 슬러그입니다." });
        return true;
      }

      const sourceSlug = body.sourceSlug || "main";
      const sourceLanding = sourceSlug !== "main"
        ? await convexQuery("cms:getLandingBySlug", { slug: sourceSlug })
        : null;
      const bootstrap = await convexQuery("cms:getBootstrap", {});
      const baseOverrides = buildBaseOverrides(body.name, rawSlug, bootstrap.siteConfig, sourceLanding);

      const nowIso = new Date().toISOString();
      const created = {
        id: "lp-" + Date.now(),
        slug: rawSlug,
        name: String(body.name || rawSlug).trim(),
        status: body.status || "active",
        memo: String(body.memo || "").trim(),
        createdAt: nowIso,
        updatedAt: nowIso,
        overrides: body.overrides ? { ...baseOverrides, ...body.overrides } : baseOverrides
      };
      await convexMutation("cms:createLanding", { landing: created });
      sendJson(res, 201, { ok: true, landing: created });
      return true;
    }

    if (pathname.startsWith("/api/admin/landings/") && (method === "PUT" || method === "DELETE")) {
      const id = decodeURIComponent(pathname.slice("/api/admin/landings/".length));
      if (method === "DELETE") {
        const resDel = await convexMutation("cms:deleteLanding", { idOrSlug: id });
        if (!resDel.deleted) {
          sendJson(res, 404, { ok: false, error: "랜딩페이지를 찾을 수 없습니다." });
          return true;
        }
        sendJson(res, 200, { ok: true });
        return true;
      }
      const body = await parseJsonBody(req);
      const patch = { ...body };
      if (body.slug) {
        patch.slug = sanitizeSlug(body.slug);
      }
      try {
        const updated = await convexMutation("cms:updateLanding", { idOrSlug: id, patch });
        if (!updated) {
          sendJson(res, 404, { ok: false, error: "랜딩페이지를 찾을 수 없습니다." });
          return true;
        }
        sendJson(res, 200, { ok: true, landing: updated });
      } catch (err) {
        if (String(err.message || "").includes("DUPLICATE_SLUG")) {
          sendJson(res, 409, { ok: false, error: "이미 사용 중인 슬러그입니다." });
          return true;
        }
        throw err;
      }
      return true;
    }

    if (pathname.startsWith("/api/admin/consults/") && (method === "PATCH" || method === "DELETE")) {
      const id = decodeURIComponent(pathname.slice("/api/admin/consults/".length));
      if (method === "DELETE") {
        const resDel = await convexMutation("cms:deleteConsult", { id });
        if (!resDel.deleted) {
          sendJson(res, 404, { ok: false, error: "상담 내역을 찾을 수 없습니다." });
          return true;
        }
        sendJson(res, 200, { ok: true });
        return true;
      }
      const body = await parseJsonBody(req);
      const updated = await convexMutation("cms:updateConsult", { id, patch: body });
      if (!updated) {
        sendJson(res, 404, { ok: false, error: "상담 내역을 찾을 수 없습니다." });
        return true;
      }
      sendJson(res, 200, { ok: true, consult: updated });
      return true;
    }

    if (pathname === "/api/admin/visits" && method === "DELETE") {
      const mode = parsedUrl.searchParams.get("mode") || "samples";
      const visits = await convexMutation("cms:clearVisits", { mode });
      sendJson(res, 200, { ok: true, visits });
      return true;
    }

    if (pathname === "/api/admin/sync" && method === "POST") {
      const body = await parseJsonBody(req);
      await convexMutation("cms:syncAll", {
        siteConfig: body.siteConfig || undefined,
        landings: Array.isArray(body.landings) ? body.landings : undefined,
        consults: Array.isArray(body.consults) ? body.consults : undefined,
        visits: Array.isArray(body.visits) ? body.visits : undefined
      });
      sendJson(res, 200, { ok: true });
      return true;
    }

    sendJson(res, 404, { ok: false, error: "존재하지 않는 API 경로입니다." });
    return true;
  } catch (err) {
    console.error("Convex API error:", err);
    sendJson(res, 500, { ok: false, error: err.message || "서버 오류가 발생했습니다." });
    return true;
  }
}

async function handleApiRequest(req, res) {
  const parsedUrl = new URL(req.url || "/", "http://localhost");
  const pathname = parsedUrl.pathname.replace(/\/+$/, "") || "/";
  const method = (req.method || "GET").toUpperCase();

  if (method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, X-Admin-Token"
    });
    res.end();
    return true;
  }

  if (!pathname.startsWith("/api/")) {
    return false;
  }

  if (getConvexUrl()) {
    return await handleConvexApiRequest(req, res, parsedUrl, pathname, method);
  }

  sendJson(res, 500, {
    ok: false,
    error: "CONVEX_URL 환경 변수가 설정되지 않았습니다. 서버(Convex) 연결을 확인해 주세요."
  });
  return true;

  try {
    // 1. Public bootstrap endpoint for homepage & cloned landing pages
    if (pathname === "/api/bootstrap" && method === "GET") {
      const slug = (parsedUrl.searchParams.get("lp") || "").trim();
      let activeLanding = null;
      if (slug && slug !== "main") {
        activeLanding = (store.landings || []).find(item => item.slug === slug) || null;
      }
      sendJson(res, 200, {
        ok: true,
        clientIp: getClientIp(req),
        siteConfig: store.siteConfig,
        landing: activeLanding,
        landingsSummary: (store.landings || []).map(l => ({
          id: l.id,
          slug: l.slug,
          name: l.name,
          status: l.status
        }))
      });
      return true;
    }

    // 2. Public tracking endpoint (pageview & conversion events)
    if (pathname === "/api/track" && method === "POST") {
      const body = await parseJsonBody(req);
      const ip = getClientIp(req);
      const uaInfo = detectUserAgent(req.headers["user-agent"] || body.userAgent || "");
      const eventType = body.eventType || "pageview";
      const sessionId = String(body.sessionId || "sess-" + Date.now());
      const now = new Date();

      if (eventType === "pageview") {
        const slug = String(body.landingSlug || "main").trim() || "main";
        const matchedLanding = (store.landings || []).find(l => l.slug === slug);
        const landingName = slug === "main"
          ? "메인 홈페이지"
          : (matchedLanding ? matchedLanding.name : slug);
        const referrer = String(body.referrer || "");
        const utmSource = String(body.utmSource || "");
        const utmMedium = String(body.utmMedium || "");
        const utmCampaign = String(body.utmCampaign || "");
        let referDomain = parseReferrerDomain(referrer);
        // Treat internal same-host referrer cleanly
        if (body.host && referDomain === String(body.host).replace(/^www\./, "").split(":")[0]) {
          referDomain = "(내부 이동)";
        }

        const visit = {
          id: "v-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
          timestamp: now.toISOString(),
          date: formatKstDate(now),
          hour: formatKstHour(now),
          ip,
          sessionId,
          landingSlug: slug,
          landingName,
          path: String(body.path || "/"),
          referrer,
          referrerDomain: referDomain,
          channel: referDomain === "(내부 이동)" ? "direct" : classifyChannel(referrer, utmSource, utmMedium),
          utmSource,
          utmMedium,
          utmCampaign,
          device: uaInfo.device,
          os: uaInfo.os,
          browser: uaInfo.browser,
          screen: String(body.screen || ""),
          converted: false,
          telClicked: false,
          isSample: false
        };
        store.visits = [visit, ...(store.visits || [])].slice(0, 5000);
        writeStore(store);
        sendJson(res, 200, { ok: true, visitId: visit.id, ip });
        return true;
      }

      if (eventType === "tel_click" || eventType === "consult_submit") {
        const target = (store.visits || []).find(v => v.sessionId === sessionId);
        if (target) {
          if (eventType === "tel_click") target.telClicked = true;
          if (eventType === "consult_submit") target.converted = true;
          writeStore(store);
        }
        sendJson(res, 200, { ok: true });
        return true;
      }

      sendJson(res, 200, { ok: true });
      return true;
    }

    // 3. Public consultation submission
    if (pathname === "/api/consults" && method === "POST") {
      const body = await parseJsonBody(req);
      const name = String(body.name || "").trim();
      const phone = String(body.phone || "").trim();
      const region = String(body.region || "").trim();
      const memo = String(body.memo || "").trim();

      if (name.length < 2 || phone.length < 9 || region.length < 2) {
        sendJson(res, 400, { ok: false, error: "필수 입력 항목을 확인해 주세요." });
        return true;
      }

      const ip = getClientIp(req);
      const uaInfo = detectUserAgent(req.headers["user-agent"] || "");
      const slug = String(body.landingSlug || "main").trim() || "main";
      const matchedLanding = (store.landings || []).find(l => l.slug === slug);
      const landingName = slug === "main"
        ? "메인 홈페이지"
        : (matchedLanding ? matchedLanding.name : (body.landingName || slug));
      const referrer = String(body.referrer || "");
      const channel = classifyChannel(referrer, body.utmSource, body.utmMedium);
      const nowIso = new Date().toISOString();

      const consult = {
        id: generateConsultId(store),
        name,
        phone,
        region,
        memo,
        status: body.status || "new",
        assignee: body.assignee || "미배정",
        adminNote: body.adminNote || "",
        landingSlug: slug,
        landingName,
        channel,
        referrer,
        ip,
        device: uaInfo.device,
        createdAt: nowIso,
        updatedAt: nowIso,
        history: [
          {
            at: nowIso,
            status: body.status || "new",
            note: body.isAdminManual ? "어드민 수동 상담 등록" : `온라인 상담 접수 (${landingName})`
          }
        ]
      };

      store.consults = [consult, ...(store.consults || [])];
      if (body.sessionId) {
        const visit = (store.visits || []).find(v => v.sessionId === body.sessionId);
        if (visit) visit.converted = true;
      }
      writeStore(store);
      sendJson(res, 201, { ok: true, consult });
      return true;
    }

    // 4. Admin Authentication
    if (pathname === "/api/auth/login" && method === "POST") {
      const body = await parseJsonBody(req);
      const hash = hashPassword(body.password || "");
      if (hash !== store.adminAuth.passwordHash) {
        sendJson(res, 401, { ok: false, error: "비밀번호가 일치하지 않습니다." });
        return true;
      }
      sendJson(res, 200, { ok: true, token: hash });
      return true;
    }

    // All routes below require admin token
    if (!checkAuthHeader(req, store)) {
      sendJson(res, 401, { ok: false, error: "관리자 인증이 필요합니다." });
      return true;
    }

    if (pathname === "/api/auth/password" && method === "PUT") {
      const body = await parseJsonBody(req);
      const nextPw = String(body.newPassword || "").trim();
      if (nextPw.length < 4) {
        sendJson(res, 400, { ok: false, error: "새 비밀번호는 4자 이상 입력해 주세요." });
        return true;
      }
      store.adminAuth.passwordHash = hashPassword(nextPw);
      store.adminAuth.updatedAt = new Date().toISOString();
      writeStore(store);
      sendJson(res, 200, { ok: true, token: store.adminAuth.passwordHash });
      return true;
    }

    // 5. Admin Full State & Sync
    if (pathname === "/api/admin/state" && method === "GET") {
      sendJson(res, 200, {
        ok: true,
        siteConfig: store.siteConfig,
        landings: store.landings || [],
        consults: store.consults || [],
        visits: store.visits || []
      });
      return true;
    }

    if (pathname === "/api/admin/config" && method === "PUT") {
      const body = await parseJsonBody(req);
      if (!body.siteConfig) {
        sendJson(res, 400, { ok: false, error: "설정 데이터가 없습니다." });
        return true;
      }
      store.siteConfig = {
        ...store.siteConfig,
        ...body.siteConfig,
        updatedAt: new Date().toISOString()
      };
      writeStore(store);
      sendJson(res, 200, { ok: true, siteConfig: store.siteConfig });
      return true;
    }

    // 6. Admin Landing Pages CRUD & Clone
    if (pathname === "/api/admin/landings" && method === "POST") {
      const body = await parseJsonBody(req);
      const rawSlug = String(body.slug || "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-_]/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "");

      if (!rawSlug || rawSlug === "main" || rawSlug === "admin") {
        sendJson(res, 400, { ok: false, error: "유효한 영문/숫자 슬러그(예: naver-ad)를 입력해 주세요." });
        return true;
      }
      if ((store.landings || []).some(l => l.slug === rawSlug)) {
        sendJson(res, 409, { ok: false, error: "이미 사용 중인 슬러그입니다." });
        return true;
      }

      const sourceSlug = body.sourceSlug || "main";
      let baseOverrides;
      if (sourceSlug !== "main") {
        const sourceLanding = (store.landings || []).find(l => l.slug === sourceSlug);
        if (sourceLanding && sourceLanding.overrides) {
          baseOverrides = JSON.parse(JSON.stringify(sourceLanding.overrides));
        }
      }
      if (!baseOverrides) {
        baseOverrides = {
          pageTitle: `리본스마트케어 | ${body.name || rawSlug}`,
          headCtaText: "설치 상담",
          consultHeadline: "우리 부모님 댁에는\n어디에 두면 좋을까요?",
          phoneOverride: store.siteConfig.footer.phone || "1600-7835",
          topBar: JSON.parse(JSON.stringify(store.siteConfig.topBar)),
          hero: JSON.parse(JSON.stringify(store.siteConfig.hero))
        };
      }

      const nowIso = new Date().toISOString();
      const created = {
        id: "lp-" + Date.now(),
        slug: rawSlug,
        name: String(body.name || rawSlug).trim(),
        status: body.status || "active",
        memo: String(body.memo || "").trim(),
        createdAt: nowIso,
        updatedAt: nowIso,
        overrides: body.overrides ? { ...baseOverrides, ...body.overrides } : baseOverrides
      };
      store.landings = [created, ...(store.landings || [])];
      writeStore(store);
      sendJson(res, 201, { ok: true, landing: created });
      return true;
    }

    if (pathname.startsWith("/api/admin/landings/") && (method === "PUT" || method === "DELETE")) {
      const id = decodeURIComponent(pathname.slice("/api/admin/landings/".length));
      const idx = (store.landings || []).findIndex(l => l.id === id || l.slug === id);
      if (idx === -1) {
        sendJson(res, 404, { ok: false, error: "랜딩페이지를 찾을 수 없습니다." });
        return true;
      }
      if (method === "DELETE") {
        store.landings.splice(idx, 1);
        writeStore(store);
        sendJson(res, 200, { ok: true });
        return true;
      }
      const body = await parseJsonBody(req);
      const nextSlug = body.slug
        ? String(body.slug).trim().toLowerCase().replace(/[^a-z0-9-_]/g, "-")
        : store.landings[idx].slug;
      if (
        nextSlug !== store.landings[idx].slug &&
        (store.landings || []).some((l, i) => i !== idx && l.slug === nextSlug)
      ) {
        sendJson(res, 409, { ok: false, error: "이미 사용 중인 슬러그입니다." });
        return true;
      }
      store.landings[idx] = {
        ...store.landings[idx],
        ...body,
        slug: nextSlug,
        updatedAt: new Date().toISOString()
      };
      writeStore(store);
      sendJson(res, 200, { ok: true, landing: store.landings[idx] });
      return true;
    }

    // 7. Admin Consultations Update / Delete
    if (pathname.startsWith("/api/admin/consults/") && (method === "PATCH" || method === "DELETE")) {
      const id = decodeURIComponent(pathname.slice("/api/admin/consults/".length));
      const idx = (store.consults || []).findIndex(c => c.id === id);
      if (idx === -1) {
        sendJson(res, 404, { ok: false, error: "상담 내역을 찾을 수 없습니다." });
        return true;
      }
      if (method === "DELETE") {
        store.consults.splice(idx, 1);
        writeStore(store);
        sendJson(res, 200, { ok: true });
        return true;
      }
      const body = await parseJsonBody(req);
      const current = store.consults[idx];
      const nowIso = new Date().toISOString();
      const nextStatus = body.status || current.status;
      const history = Array.isArray(current.history) ? [...current.history] : [];

      if (body.status && body.status !== current.status) {
        history.push({
          at: nowIso,
          status: nextStatus,
          note: body.historyNote || `상태 변경: ${nextStatus}`
        });
      } else if (body.historyNote) {
        history.push({
          at: nowIso,
          status: nextStatus,
          note: body.historyNote
        });
      }

      store.consults[idx] = {
        ...current,
        ...body,
        status: nextStatus,
        updatedAt: nowIso,
        history
      };
      writeStore(store);
      sendJson(res, 200, { ok: true, consult: store.consults[idx] });
      return true;
    }

    // 8. Admin Analytics Management (clear sample logs or all logs, import/sync store)
    if (pathname === "/api/admin/visits" && method === "DELETE") {
      const mode = parsedUrl.searchParams.get("mode") || "samples";
      if (mode === "all") {
        store.visits = [];
      } else {
        store.visits = (store.visits || []).filter(v => !v.isSample);
      }
      writeStore(store);
      sendJson(res, 200, { ok: true, visits: store.visits });
      return true;
    }

    if (pathname === "/api/admin/sync" && method === "POST") {
      const body = await parseJsonBody(req);
      if (body.siteConfig) store.siteConfig = body.siteConfig;
      if (Array.isArray(body.landings)) store.landings = body.landings;
      if (Array.isArray(body.consults)) store.consults = body.consults;
      if (Array.isArray(body.visits)) store.visits = body.visits;
      writeStore(store);
      sendJson(res, 200, { ok: true });
      return true;
    }

    sendJson(res, 404, { ok: false, error: "존재하지 않는 API 경로입니다." });
    return true;
  } catch (err) {
    console.error("API error:", err);
    sendJson(res, 500, { ok: false, error: err.message || "서버 오류가 발생했습니다." });
    return true;
  }
}

module.exports = {
  handleApiRequest,
  getDefaultStore,
  readStore
};
