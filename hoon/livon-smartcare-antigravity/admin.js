(function () {
  const LS_TOKEN_KEY = "livon_admin_token";
  const LS_CONFIG_KEY = "livon_cms_site_config";
  const LS_LANDINGS_KEY = "livon_cms_landings";
  const LS_CONSULTS_KEY = "livon_cms_consults";
  const LS_VISITS_KEY = "livon_cms_visits";

  const STATUS_META = {
    new: { label: "신규접수", cls: "st-new" },
    pending: { label: "상담대기", cls: "st-pending" },
    in_progress: { label: "상담중", cls: "st-in_progress" },
    scheduled: { label: "설치예약", cls: "st-scheduled" },
    completed: { label: "설치완료", cls: "st-completed" },
    canceled: { label: "보류/취소", cls: "st-canceled" }
  };

  const CHANNEL_META = {
    naver: { label: "네이버", cls: "ch-naver", color: "#059669" },
    google: { label: "구글", cls: "ch-google", color: "#2563eb" },
    kakao: { label: "카카오/다음", cls: "ch-kakao", color: "#ca8a04" },
    social: { label: "SNS(인스타/유튜브)", cls: "ch-social", color: "#c026d3" },
    direct: { label: "직접 유입", cls: "ch-direct", color: "#64748b" },
    referral: { label: "기타 외부링크", cls: "ch-referral", color: "#7c3aed" }
  };

  const HERO_GRADIENTS = [
    { name: "라벤더 블러시", val: "linear-gradient(112deg,#b7b1e7 0%,#cda6d4 44%,#ec95b6 81%,#ec94b2 100%)" },
    { name: "스카이 로즈", val: "linear-gradient(112deg,#9ec4e8 0%,#b8b5ea 45%,#e59ec0 100%)" },
    { name: "피치 오키드", val: "linear-gradient(112deg,#ecc8a6 0%,#e7a8ba 48%,#ce9dc9 100%)" },
    { name: "세이지 민트", val: "linear-gradient(112deg,#a8e0d0 0%,#b7d8e8 50%,#d4c2ef 100%)" },
    { name: "웜 코랄", val: "linear-gradient(112deg,#f6d0b8 0%,#f2b0b8 50%,#e39ab8 100%)" }
  ];

  const ASSET_PRESETS = [
    { label: "어머니 인물 연출", url: "assets/story/cover-person.webp" },
    { label: "케어비전 누끼", url: "assets/story/vision-cut.webp" },
    { label: "케어비전 정면", url: "assets/story/vision.webp" },
    { label: "AI 수면 돌봄 사진", url: "assets/ai-sleep-care.jpg" },
    { label: "가족 영상통화 사진", url: "assets/family-video-call.jpg" },
    { label: "아침 식탁 연출", url: "assets/morning-editorial.webp" },
    { label: "휴대폰 일러스트", url: "assets/family-phone.webp" },
    { label: "집 모형 일러스트", url: "assets/family-house.webp" }
  ];

  const PAGE_TITLES = {
    dashboard: ["대시보드 요약", "실시간 운영 지표와 최근 접수된 상담·유입 내역을 한눈에 확인합니다."],
    consults: ["상담 관리", "온라인 및 전화 상담 내역을 6단계 상태값별로 구분하고 상담 기록을 관리합니다."],
    hero: ["히어로 배너 관리", "메인 히어로 롤링 배너 3종과 우측 서브 배너 2종, 하단 스트립 바를 수정합니다."],
    popups: ["팝업 · 상단 띠배너 관리", "최상단 얇은 가로 바 배너와 이벤트/공지 레이어 팝업을 설정합니다."],
    landings: ["랜딩페이지 복제 관리", "캠페인별 랜딩페이지를 복제 생성하고 전용 URL 및 개별 배너·문구를 관리합니다."],
    analytics: ["상세 통계 분석", "일자별 방문 추이, 유입경로(채널·도메인·UTM), 접속자 IP 및 전환율을 분석합니다."],
    footer: ["푸터 · 약관 관리", "기업형 하단 푸터의 사업자 정보, 고객센터, SNS 링크, 어드민 바로가기 및 약관을 관리합니다."]
  };

  let authToken = sessionStorage.getItem(LS_TOKEN_KEY) || localStorage.getItem(LS_TOKEN_KEY) || "";
  let state = {
    siteConfig: null,
    landings: [],
    consults: [],
    visits: []
  };

  let activeTab = "dashboard";
  let consultStatusFilter = "all";
  let editingLandingId = null;

  function readLS(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeLS(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch {
      // Ignore quota errors
    }
  }

  function persistLocalMirror() {
    if (state.siteConfig) writeLS(LS_CONFIG_KEY, state.siteConfig);
    writeLS(LS_LANDINGS_KEY, state.landings || []);
    writeLS(LS_CONSULTS_KEY, state.consults || []);
    writeLS(LS_VISITS_KEY, state.visits || []);
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById("admin-toast");
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.hidden = true;
    }, 2800);
  }

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatDateTime(iso) {
    if (!iso) return "-";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    const pad = n => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function getKstTodayStr() {
    return new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
  }

  async function sha256Hex(text) {
    if (window.crypto && window.crypto.subtle) {
      const buf = new TextEncoder().encode(text);
      const digest = await window.crypto.subtle.digest("SHA-256", buf);
      return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, "0")).join("");
    }
    return text;
  }

  async function apiFetch(url, options = {}) {
    const headers = {
      "Content-Type": "application/json",
      ...(options.headers || {})
    };
    if (authToken) headers["X-Admin-Token"] = authToken;
    const resp = await fetch(url, { ...options, headers, cache: "no-store" });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      const err = new Error(data.error || `요청 실패 (${resp.status})`);
      err.status = resp.status;
      throw err;
    }
    return data;
  }

  function mergeById(serverArr, localArr) {
    const map = new Map();
    [...(serverArr || []), ...(localArr || [])].forEach(item => {
      if (!item || !item.id) return;
      const prev = map.get(item.id);
      if (!prev) {
        map.set(item.id, item);
      } else {
        const tPrev = Date.parse(prev.updatedAt || prev.timestamp || prev.createdAt || 0);
        const tCurr = Date.parse(item.updatedAt || item.timestamp || item.createdAt || 0);
        if (tCurr >= tPrev) map.set(item.id, item);
      }
    });
    return [...map.values()];
  }

  function createClientFallbackState() {
    const today = getKstTodayStr();
    return {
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
        hero: {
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
        },
        popups: [],
        footer: {
          brandName: "리본스마트케어",
          brandSlogan: "부모님의 평온한 일상과 가족의 안심을 잇는 선제적 AI 시니어 스마트 돌봄 서비스",
          companyName: "주식회사 하이디어솔루션즈",
          ceo: "김영훈",
          bizNumber: "215-87-94120",
          telecomNumber: "제2024-서울강남-04821호",
          address: "서울특별시 강남구 테헤란로 419, 리본스마트케어센터 8층",
          email: "care@livonsmartcare.co.kr",
          privacyOfficer: "개인정보보호책임자 박지훈 (privacy@livonsmartcare.co.kr)",
          phone: "1600-7835",
          hours: "평일 09:00 ~ 18:00 (점심 12:00 ~ 13:00 · 주말 및 공휴일 휴무)",
          emergencyNote: "응급호출 및 AI 이상징후 119 연계 관제 모니터링은 365일 24시간 연중무휴 운영됩니다.",
          certBadges: ["산업통상자원부 신제품(NEP) 인증", "조달청 혁신제품 공식 지정", "산업융합 혁신품목 선정"],
          snsLinks: [
            { label: "네이버 공식 블로그", url: "https://blog.naver.com", enabled: true },
            { label: "유튜브 채널", url: "https://www.youtube.com", enabled: true },
            { label: "온라인 설치 상담", url: "#contact", enabled: true }
          ],
          copyright: "© 2026 HIDEA SOLUTIONS Co., Ltd. LIVON SMARTCARE. All rights reserved.",
          showAdminShortcut: true,
          adminShortcutLabel: "어드민 바로가기",
          termsText: "",
          privacyText: ""
        }
      },
      landings: [],
      consults: [],
      visits: [
        {
          id: "v-fallback-1",
          timestamp: new Date().toISOString(),
          date: today,
          hour: 10,
          ip: "127.0.0.1",
          sessionId: "sess-fallback",
          landingSlug: "main",
          landingName: "메인 홈페이지",
          path: "/",
          referrer: "",
          referrerDomain: "(직접 유입)",
          channel: "direct",
          device: "Desktop",
          os: "Windows",
          browser: "Chrome",
          converted: false,
          telClicked: false,
          isSample: true
        }
      ]
    };
  }

  async function loadAdminState() {
    const localCfg = readLS(LS_CONFIG_KEY, null);
    const localLandings = readLS(LS_LANDINGS_KEY, []);
    const localConsults = readLS(LS_CONSULTS_KEY, []);
    const localVisits = readLS(LS_VISITS_KEY, []);

    try {
      const data = await apiFetch("/api/admin/state");
      const srvCfg = data.siteConfig;
      const localTime = localCfg && localCfg.updatedAt ? Date.parse(localCfg.updatedAt) : 0;
      const srvTime = srvCfg && srvCfg.updatedAt ? Date.parse(srvCfg.updatedAt) : 0;

      const needSyncUp = localCfg && localTime > srvTime;
      state.siteConfig = needSyncUp ? localCfg : srvCfg;
      state.landings = mergeById(data.landings, localLandings);
      state.consults = mergeById(data.consults, localConsults).sort(
        (a, b) => Date.parse(b.createdAt || 0) - Date.parse(a.createdAt || 0)
      );
      state.visits = mergeById(data.visits, localVisits).sort(
        (a, b) => Date.parse(b.timestamp || 0) - Date.parse(a.timestamp || 0)
      );

      persistLocalMirror();
      if (needSyncUp) {
        apiFetch("/api/admin/sync", {
          method: "POST",
          body: JSON.stringify(state)
        }).catch(() => {});
      }
      return true;
    } catch (err) {
      if (err.status === 401) {
        logout();
        return false;
      }
      // Offline / pure static fallback (works even on first visit when localStorage is empty)
      if (localCfg) {
        state.siteConfig = localCfg;
        state.landings = localLandings;
        state.consults = localConsults;
        state.visits = localVisits;
      } else {
        const fb = createClientFallbackState();
        state.siteConfig = fb.siteConfig;
        state.landings = fb.landings;
        state.consults = localConsults.length ? localConsults : fb.consults;
        state.visits = localVisits.length ? localVisits : fb.visits;
        persistLocalMirror();
      }
      return true;
    }
  }

  function logout() {
    authToken = "";
    sessionStorage.removeItem(LS_TOKEN_KEY);
    localStorage.removeItem(LS_TOKEN_KEY);
    document.getElementById("admin-app").hidden = true;
    document.getElementById("admin-login-screen").hidden = false;
  }

  async function enterAdminConsole() {
    const ok = await loadAdminState();
    if (!ok || !state.siteConfig) return;
    document.getElementById("admin-login-screen").hidden = true;
    document.getElementById("admin-app").hidden = false;
    initDefaultAnalyticsDates();
    renderAll();
  }

  // Image file upload helper -> clean resized DataURL so payload stays light
  function bindImageUploadInput(fileInput, onUrlReady) {
    fileInput.addEventListener("change", () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 1200;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            const ratio = Math.min(maxDim / width, maxDim / height);
            width = Math.round(width * ratio);
            height = Math.round(height * ratio);
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, width, height);
          const mime = file.type === "image/png" ? "image/png" : "image/webp";
          const dataUrl = canvas.toDataURL(mime, 0.86);
          onUrlReady(dataUrl);
          showToast("이미지가 업로드되어 적용되었습니다. 상단 [변경사항 저장하기]를 눌러 확정하세요.");
        };
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });
  }

  function switchTab(tabKey) {
    activeTab = tabKey;
    document.querySelectorAll(".nav-item[data-tab]").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.tab === tabKey);
    });
    document.querySelectorAll(".tab-panel").forEach(panel => {
      panel.hidden = panel.id !== "tab-" + tabKey;
    });
    const [title, sub] = PAGE_TITLES[tabKey] || ["어드민", ""];
    document.getElementById("current-page-title").textContent = title;
    document.getElementById("current-page-sub").textContent = sub;
    document.querySelector(".admin-sidebar").classList.remove("open");

    if (tabKey === "dashboard") renderDashboard();
    else if (tabKey === "consults") renderConsultsTab();
    else if (tabKey === "analytics") renderAnalyticsTab();
    else if (tabKey === "landings") renderLandingsTab();
  }

  function updateSidebarConsultBadge() {
    const newCount = (state.consults || []).filter(c => c.status === "new").length;
    const badge = document.getElementById("nav-new-consult-badge");
    if (!badge) return;
    badge.textContent = String(newCount);
    badge.hidden = newCount === 0;
  }

  // ==================== 1. DASHBOARD ====================
  function renderDashboard() {
    updateSidebarConsultBadge();
    const today = getKstTodayStr();
    const visits = state.visits || [];
    const consults = state.consults || [];
    const todayVisits = visits.filter(v => v.date === today);
    const uniqueIps = new Set(visits.map(v => v.ip)).size;
    const newConsults = consults.filter(c => c.status === "new").length;
    const activeSlides = ((state.siteConfig.hero && state.siteConfig.hero.slides) || []).filter(s => s.enabled !== false).length;
    const activePopups = (state.siteConfig.popups || []).filter(p => p.enabled).length;
    const topBarOn = state.siteConfig.topBar && state.siteConfig.topBar.enabled;
    const activeLandings = (state.landings || []).filter(l => l.status === "active").length;

    const kpiGrid = document.getElementById("dash-kpi-grid");
    kpiGrid.innerHTML = `
      <div class="stat-card accent">
        <span class="stat-label">신규 접수 상담</span>
        <strong class="stat-value">${newConsults}건</strong>
        <span class="stat-meta">전체 누적 상담 ${consults.length}건</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">누적 페이지뷰 / 순방문(IP)</span>
        <strong class="stat-value">${visits.length.toLocaleString()} <small style="font-size:15px;color:#6e656a">/ ${uniqueIps}명</small></strong>
        <span class="stat-meta">오늘 유입 ${todayVisits.length}건 (${today})</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">배너 · 팝업 운영 상태</span>
        <strong class="stat-value">히어로 ${activeSlides}종</strong>
        <span class="stat-meta">상단 띠배너 ${topBarOn ? "ON" : "OFF"} · 활성 팝업 ${activePopups}개</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">운영 중 복제 랜딩페이지</span>
        <strong class="stat-value">${activeLandings}개</strong>
        <span class="stat-meta">기본 메인 + 복제 총 ${(state.landings || []).length + 1}개 채널</span>
      </div>
    `;

    const cBody = document.querySelector("#dash-recent-consults tbody");
    cBody.innerHTML = consults.slice(0, 6).map(c => {
      const st = STATUS_META[c.status] || STATUS_META.new;
      return `<tr style="cursor:pointer" data-open-consult="${escapeHtml(c.id)}">
        <td>${escapeHtml(formatDateTime(c.createdAt))}</td>
        <td><strong>${escapeHtml(c.name)}</strong></td>
        <td>${escapeHtml(c.phone)}</td>
        <td>${escapeHtml(c.region)}</td>
        <td>${escapeHtml(c.landingName || "메인 홈페이지")}</td>
        <td><span class="st-badge ${st.cls}">${st.label}</span></td>
      </tr>`;
    }).join("") || `<tr><td colspan="6" style="text-align:center;color:#777">접수된 상담 내역이 없습니다.</td></tr>`;

    cBody.querySelectorAll("[data-open-consult]").forEach(row => {
      row.addEventListener("click", () => openConsultDetailModal(row.dataset.openConsult));
    });

    const vBody = document.querySelector("#dash-recent-visits tbody");
    vBody.innerHTML = visits.slice(0, 6).map(v => {
      const ch = CHANNEL_META[v.channel] || CHANNEL_META.direct;
      return `<tr>
        <td>${escapeHtml(formatDateTime(v.timestamp))}</td>
        <td><code>${escapeHtml(v.ip)}</code></td>
        <td><span class="ch-badge ${ch.cls}">${ch.label}</span></td>
        <td>${escapeHtml(v.referrerDomain || "(직접 유입)")}</td>
        <td>${escapeHtml(v.device)} · ${escapeHtml(v.os)}</td>
      </tr>`;
    }).join("") || `<tr><td colspan="5" style="text-align:center;color:#777">방문 기록이 없습니다.</td></tr>`;
  }

  // ==================== 2. CONSULTS MANAGEMENT ====================
  function renderConsultsTab() {
    updateSidebarConsultBadge();
    const consults = state.consults || [];

    // Populate landing filter options
    const lfSelect = document.getElementById("consult-landing-filter");
    const currentLf = lfSelect.value || "all";
    lfSelect.innerHTML = `<option value="all">모든 랜딩페이지</option><option value="main">메인 홈페이지</option>` +
      (state.landings || []).map(l => `<option value="${escapeHtml(l.slug)}">${escapeHtml(l.name)} (${escapeHtml(l.slug)})</option>`).join("");
    lfSelect.value = currentLf;

    // Render status filter pills
    const counts = { all: consults.length };
    Object.keys(STATUS_META).forEach(k => { counts[k] = 0; });
    consults.forEach(c => { counts[c.status] = (counts[c.status] || 0) + 1; });

    const tabsWrap = document.getElementById("consult-status-tabs");
    const pillItems = [
      ["all", "전체"],
      ...Object.entries(STATUS_META).map(([k, v]) => [k, v.label])
    ];
    tabsWrap.innerHTML = pillItems.map(([key, label]) => `
      <button type="button" class="status-tab-btn ${consultStatusFilter === key ? "active" : ""}" data-st-filter="${key}">
        ${label} <span>${counts[key] || 0}</span>
      </button>
    `).join("");

    tabsWrap.querySelectorAll("[data-st-filter]").forEach(btn => {
      btn.addEventListener("click", () => {
        consultStatusFilter = btn.dataset.stFilter;
        renderConsultsTab();
      });
    });

    const q = (document.getElementById("consult-search").value || "").trim().toLowerCase();
    const filtered = consults.filter(c => {
      if (consultStatusFilter !== "all" && c.status !== consultStatusFilter) return false;
      if (lfSelect.value !== "all" && (c.landingSlug || "main") !== lfSelect.value) return false;
      if (!q) return true;
      const hay = [c.id, c.name, c.phone, c.region, c.memo, c.adminNote, c.assignee, c.ip, c.landingName].join(" ").toLowerCase();
      return hay.includes(q);
    });

    const tbody = document.querySelector("#consults-table tbody");
    tbody.innerHTML = filtered.map(c => {
      const st = STATUS_META[c.status] || STATUS_META.new;
      const ch = CHANNEL_META[c.channel] || CHANNEL_META.direct;
      const statusOptions = Object.entries(STATUS_META).map(([k, v]) =>
        `<option value="${k}" ${c.status === k ? "selected" : ""}>${v.label}</option>`
      ).join("");

      return `<tr>
        <td>
          <strong>${escapeHtml(c.id)}</strong><br>
          <small style="color:#6e656a">${escapeHtml(formatDateTime(c.createdAt))}</small>
        </td>
        <td>
          <strong>${escapeHtml(c.name)}</strong><br>
          <a href="tel:${escapeHtml((c.phone || "").replace(/\D/g, ""))}" style="color:#8c405b;font-weight:700">${escapeHtml(c.phone)}</a>
        </td>
        <td>${escapeHtml(c.region)}</td>
        <td style="max-width:250px">
          <div style="overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical">${escapeHtml(c.memo || "-")}</div>
          ${c.adminNote ? `<small style="color:#1d4ed8;display:block;margin-top:3px">📝 ${escapeHtml(c.adminNote)}</small>` : ""}
        </td>
        <td>
          <div><strong>${escapeHtml(c.landingName || "메인 홈페이지")}</strong></div>
          <div style="margin-top:3px"><span class="ch-badge ${ch.cls}">${ch.label}</span> <code>${escapeHtml(c.ip || "-")}</code></div>
        </td>
        <td>${escapeHtml(c.assignee || "미배정")}</td>
        <td>
          <div style="display:flex;align-items:center;gap:6px">
            <span class="st-badge ${st.cls}">${st.label}</span>
            <select class="adm-select sm" data-quick-status="${escapeHtml(c.id)}" aria-label="상태 변경">
              ${statusOptions}
            </select>
          </div>
        </td>
        <td>
          <button type="button" class="adm-btn outline sm" data-detail-consult="${escapeHtml(c.id)}">상세 · 메모</button>
        </td>
      </tr>`;
    }).join("") || `<tr><td colspan="8" style="text-align:center;padding:28px;color:#777">조건에 해당하는 상담 내역이 없습니다.</td></tr>`;

    tbody.querySelectorAll("[data-quick-status]").forEach(sel => {
      sel.addEventListener("change", async () => {
        const id = sel.dataset.quickStatus;
        const nextStatus = sel.value;
        await updateConsultRecord(id, {
          status: nextStatus,
          historyNote: `목록에서 상태 변경 → ${STATUS_META[nextStatus].label}`
        });
        showToast(`상담 상태가 [${STATUS_META[nextStatus].label}](으)로 변경되었습니다.`);
      });
    });

    tbody.querySelectorAll("[data-detail-consult]").forEach(btn => {
      btn.addEventListener("click", () => openConsultDetailModal(btn.dataset.detailConsult));
    });
  }

  async function updateConsultRecord(id, patch) {
    try {
      const res = await apiFetch(`/api/admin/consults/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify(patch)
      });
      const idx = state.consults.findIndex(c => c.id === id);
      if (idx !== -1 && res.consult) state.consults[idx] = res.consult;
    } catch {
      const idx = state.consults.findIndex(c => c.id === id);
      if (idx !== -1) {
        const curr = state.consults[idx];
        const nowIso = new Date().toISOString();
        const history = [...(curr.history || [])];
        if (patch.historyNote || (patch.status && patch.status !== curr.status)) {
          history.push({ at: nowIso, status: patch.status || curr.status, note: patch.historyNote || "정보 수정" });
        }
        state.consults[idx] = { ...curr, ...patch, updatedAt: nowIso, history };
      }
    }
    persistLocalMirror();
    renderConsultsTab();
    if (activeTab === "dashboard") renderDashboard();
  }

  function openConsultDetailModal(id) {
    const c = (state.consults || []).find(item => item.id === id);
    if (!c) return;
    const dialog = document.getElementById("modal-consult-detail");
    document.getElementById("cd-modal-id").textContent = `상담 상세 관리 · ${c.id}`;
    const ch = CHANNEL_META[c.channel] || CHANNEL_META.direct;
    const statusOpts = Object.entries(STATUS_META).map(([k, v]) =>
      `<option value="${k}" ${c.status === k ? "selected" : ""}>${v.label}</option>`
    ).join("");

    const body = document.getElementById("cd-modal-body");
    body.innerHTML = `
      <div class="form-grid-2">
        <div class="field"><label>신청자 성명</label><input type="text" id="cd-name" class="adm-input" value="${escapeHtml(c.name)}"></div>
        <div class="field"><label>연락처</label><input type="text" id="cd-phone" class="adm-input" value="${escapeHtml(c.phone)}"></div>
      </div>
      <div class="field"><label>설치 희망 지역</label><input type="text" id="cd-region" class="adm-input" value="${escapeHtml(c.region)}"></div>
      <div class="field"><label>고객 문의사항 / 부모님 생활 패턴</label><textarea id="cd-memo" class="adm-textarea" rows="3">${escapeHtml(c.memo || "")}</textarea></div>
      <div class="history-log-box">
        <div><strong>유입 랜딩:</strong> ${escapeHtml(c.landingName || "메인 홈페이지")} (<code>${escapeHtml(c.landingSlug || "main")}</code>)</div>
        <div><strong>유입 채널 / IP:</strong> <span class="ch-badge ${ch.cls}">${ch.label}</span> · <code>${escapeHtml(c.ip || "-")}</code> · ${escapeHtml(c.device || "-")}</div>
        <div><strong>상세 리퍼러:</strong> ${escapeHtml(c.referrer || "(직접 접속)")}</div>
      </div>
      <div class="form-grid-2">
        <div class="field">
          <label>상담 상태값 구분</label>
          <select id="cd-status" class="adm-select">${statusOpts}</select>
        </div>
        <div class="field">
          <label>담당자 배정</label>
          <input type="text" id="cd-assignee" class="adm-input" value="${escapeHtml(c.assignee || "")}" placeholder="예: 이민지 매니저">
        </div>
      </div>
      <div class="field">
        <label>관리자 상담 메모 (통화 결과·방문 희망일 등)</label>
        <textarea id="cd-admin-note" class="adm-textarea" rows="3" placeholder="상담 처리 내용을 기록하세요.">${escapeHtml(c.adminNote || "")}</textarea>
      </div>
      <div class="field">
        <label>상태 변경 및 처리 이력</label>
        <div class="history-log-box">
          ${(c.history || []).slice().reverse().map(h => {
            const st = STATUS_META[h.status] || STATUS_META.new;
            return `<div><span class="st-badge ${st.cls}">${st.label}</span> <strong>${escapeHtml(formatDateTime(h.at))}</strong> — ${escapeHtml(h.note || "")}</div>`;
          }).join("") || "<div>이력이 없습니다.</div>"}
        </div>
      </div>
      <div class="dialog-actions" style="justify-content:space-between">
        <button type="button" id="cd-delete-btn" class="adm-btn danger">상담 삭제</button>
        <div style="display:flex;gap:8px">
          <button type="button" class="adm-btn outline" data-close-dialog="modal-consult-detail">닫기</button>
          <button type="button" id="cd-save-btn" class="adm-btn primary">저장하기</button>
        </div>
      </div>
    `;

    body.querySelector("[data-close-dialog]").onclick = () => dialog.close();
    document.getElementById("cd-save-btn").onclick = async () => {
      const nextStatus = document.getElementById("cd-status").value;
      const nextNote = document.getElementById("cd-admin-note").value.trim();
      await updateConsultRecord(c.id, {
        name: document.getElementById("cd-name").value.trim(),
        phone: document.getElementById("cd-phone").value.trim(),
        region: document.getElementById("cd-region").value.trim(),
        memo: document.getElementById("cd-memo").value.trim(),
        status: nextStatus,
        assignee: document.getElementById("cd-assignee").value.trim() || "미배정",
        adminNote: nextNote,
        historyNote: nextStatus !== c.status
          ? `상태 [${STATUS_META[nextStatus].label}] 변경${nextNote ? " · " + nextNote : ""}`
          : (nextNote !== (c.adminNote || "") ? `상담 메모 업데이트: ${nextNote}` : "")
      });
      dialog.close();
      showToast("상담 상세 정보가 저장되었습니다.");
    };

    document.getElementById("cd-delete-btn").onclick = async () => {
      if (!confirm(`[${c.name}]님의 상담 내역을 정말 삭제하시겠습니까?`)) return;
      try {
        await apiFetch(`/api/admin/consults/${encodeURIComponent(c.id)}`, { method: "DELETE" });
      } catch {
        // Offline fallback
      }
      state.consults = state.consults.filter(item => item.id !== c.id);
      persistLocalMirror();
      dialog.close();
      renderConsultsTab();
      showToast("상담 내역이 삭제되었습니다.");
    };

    dialog.showModal();
  }

  // ==================== 3. HERO BANNERS EDITOR ====================
  function buildHeroSlidesForm(container, slidesArray, prefix) {
    container.innerHTML = slidesArray.map((slide, idx) => {
      const presetOptions = `<option value="">프리셋 이미지 선택...</option>` +
        ASSET_PRESETS.map(p => `<option value="${escapeHtml(p.url)}">${escapeHtml(p.label)}</option>`).join("");
      const gradBtns = HERO_GRADIENTS.map(g =>
        `<button type="button" class="adm-btn ghost xs" data-grad-val="${escapeHtml(g.val)}" data-slide-idx="${idx}">${g.name}</button>`
      ).join("");

      return `
        <div class="sub-editor-card" data-hero-slide-card="${idx}">
          <div class="sub-card-top">
            <strong>히어로 배너 ${idx + 1}</strong>
            <label class="switch-label">
              <input type="checkbox" class="hs-enabled" ${slide.enabled !== false ? "checked" : ""}>
              <span>노출</span>
            </label>
          </div>
          <div class="mini-hero-preview" style="background:${escapeHtml(slide.bgGradient || HERO_GRADIENTS[0].val)}">
            <small class="pv-eyebrow">${escapeHtml(slide.eyebrow || "")}</small>
            <h4 class="pv-title">${slide.title || ""}</h4>
            ${slide.personImg ? `<img class="pv-img" src="${escapeHtml(slide.personImg)}" alt="">` : `<img class="pv-img" hidden alt="">`}
          </div>
          <div class="field">
            <label>상단 소제목</label>
            <input type="text" class="adm-input hs-eyebrow" value="${escapeHtml(slide.eyebrow || "")}">
          </div>
          <div class="field">
            <label>메인 타이틀 (<code>&lt;em&gt;</code> 강조, <code>&lt;br&gt;</code> 줄바꿈)</label>
            <textarea class="adm-textarea hs-title" rows="2">${escapeHtml(slide.title || "")}</textarea>
          </div>
          <div class="form-grid-2">
            <div class="field">
              <label>CTA 버튼 문구</label>
              <input type="text" class="adm-input hs-cta-text" value="${escapeHtml(slide.ctaText || "")}">
            </div>
            <div class="field">
              <label>버튼 클릭 동작</label>
              <input type="text" class="adm-input hs-cta-action" list="cta-action-suggestions" value="${escapeHtml(slide.ctaAction || "modal:consult")}">
            </div>
          </div>
          <div class="field">
            <label>배경 그라데이션 / 컬러</label>
            <div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:4px">${gradBtns}</div>
            <input type="text" class="adm-input hs-bg" value="${escapeHtml(slide.bgGradient || "")}">
          </div>
          <div class="field">
            <label>우측 메인 이미지 (URL · 프리셋 · 파일 업로드)</label>
            <input type="text" class="adm-input hs-person-img" value="${escapeHtml(slide.personImg || "")}">
            <div class="img-picker-row">
              <select class="adm-select sm hs-person-preset">${presetOptions}</select>
              <label class="adm-btn outline sm file-btn">업로드<input type="file" class="hs-person-file" accept="image/*" hidden></label>
            </div>
          </div>
          <div class="form-grid-2">
            <div class="field">
              <label>좌하단 기기 이미지 URL</label>
              <input type="text" class="adm-input hs-device-img" value="${escapeHtml(slide.deviceImg || "")}">
            </div>
            <div class="field">
              <label>우하단 캡션 문구</label>
              <input type="text" class="adm-input hs-caption" value="${escapeHtml(slide.caption || "")}">
            </div>
          </div>
        </div>
      `;
    }).join("") + `
      <datalist id="cta-action-suggestions">
        <option value="modal:consult">상담 신청 모달 열기</option>
        <option value="modal:pricing">요금 상세 모달 열기</option>
        <option value="#plans">구독 요금 섹션 이동</option>
        <option value="#ai-care">선제적 AI 돌봄 섹션 이동</option>
        <option value="#alerts">생활 알림 체험 섹션 이동</option>
        <option value="#rooms">공간별 설치 섹션 이동</option>
      </datalist>
    `;

    container.querySelectorAll("[data-hero-slide-card]").forEach(card => {
      const pvBox = card.querySelector(".mini-hero-preview");
      const pvEye = card.querySelector(".pv-eyebrow");
      const pvTitle = card.querySelector(".pv-title");
      const pvImg = card.querySelector(".pv-img");
      const eyeIn = card.querySelector(".hs-eyebrow");
      const titleIn = card.querySelector(".hs-title");
      const bgIn = card.querySelector(".hs-bg");
      const personIn = card.querySelector(".hs-person-img");
      const presetSel = card.querySelector(".hs-person-preset");
      const fileIn = card.querySelector(".hs-person-file");

      const refreshPreview = () => {
        pvBox.style.background = bgIn.value || HERO_GRADIENTS[0].val;
        pvEye.textContent = eyeIn.value;
        pvTitle.innerHTML = titleIn.value;
        if (personIn.value) {
          pvImg.src = personIn.value;
          pvImg.hidden = false;
        } else {
          pvImg.hidden = true;
        }
      };

      [eyeIn, titleIn, bgIn, personIn].forEach(el => el.addEventListener("input", refreshPreview));
      card.querySelectorAll("[data-grad-val]").forEach(btn => {
        btn.addEventListener("click", () => {
          bgIn.value = btn.dataset.gradVal;
          refreshPreview();
        });
      });
      presetSel.addEventListener("change", () => {
        if (presetSel.value) {
          personIn.value = presetSel.value;
          refreshPreview();
        }
      });
      bindImageUploadInput(fileIn, dataUrl => {
        personIn.value = dataUrl;
        refreshPreview();
      });
    });
  }

  function collectHeroSlidesFromDom(container) {
    return [...container.querySelectorAll("[data-hero-slide-card]")].map((card, idx) => ({
      id: `${idx + 1}`,
      enabled: card.querySelector(".hs-enabled").checked,
      eyebrow: card.querySelector(".hs-eyebrow").value.trim(),
      title: card.querySelector(".hs-title").value.trim(),
      ctaText: card.querySelector(".hs-cta-text").value.trim(),
      ctaAction: card.querySelector(".hs-cta-action").value.trim() || "modal:consult",
      bgGradient: card.querySelector(".hs-bg").value.trim(),
      personImg: card.querySelector(".hs-person-img").value.trim(),
      deviceImg: card.querySelector(".hs-device-img").value.trim(),
      caption: card.querySelector(".hs-caption").value.trim()
    }));
  }

  function renderHeroEditor() {
    const hero = state.siteConfig.hero || {};
    document.getElementById("hero-autoplay").checked = hero.autoplay !== false;
    document.getElementById("hero-interval").value = hero.intervalSec || 6;

    const slides = Array.isArray(hero.slides) ? [...hero.slides] : [];
    while (slides.length < 3) {
      slides.push({
        id: `slide-${slides.length + 1}`,
        enabled: false,
        eyebrow: "신규 배너 소제목",
        title: "새로운 <em>안심 혜택</em>을<br>만나보세요.",
        ctaText: "자세히 보기",
        ctaAction: "modal:consult",
        bgGradient: HERO_GRADIENTS[slides.length % HERO_GRADIENTS.length].val,
        personImg: "assets/story/cover-person.webp",
        deviceImg: "assets/story/vision-cut.webp",
        caption: "케어비전 실물 · 인물 연출"
      });
    }
    buildHeroSlidesForm(document.getElementById("hero-slides-editor"), slides.slice(0, 3), "main");

    // Side 2 cards
    const sideCards = hero.sideCards || [];
    const sideContainer = document.getElementById("hero-sidecards-editor");
    sideContainer.innerHTML = [0, 1].map(idx => {
      const c = sideCards[idx] || {};
      return `
        <div class="sub-editor-card" data-side-card="${idx}">
          <div class="sub-card-top"><strong>우측 서브 배너 ${idx + 1} (${idx === 0 ? "상단" : "하단"})</strong></div>
          <div class="form-grid-2">
            <div class="field"><label>상단 라벨 뱃지</label><input type="text" class="adm-input sc-label" value="${escapeHtml(c.label || "")}"></div>
            <div class="field"><label>하단 링크 문구</label><input type="text" class="adm-input sc-link-text" value="${escapeHtml(c.linkText || "")}"></div>
          </div>
          <div class="field"><label>배너 강조 문구 (<code>&lt;br&gt;</code> 줄바꿈 가능)</label><input type="text" class="adm-input sc-title" value="${escapeHtml(c.title || "")}"></div>
          <div class="form-grid-3">
            <div class="field"><label>이동 경로</label><input type="text" class="adm-input sc-href" value="${escapeHtml(c.href || "#")}"></div>
            <div class="field"><label>배경색</label><input type="text" class="adm-input sc-bg" value="${escapeHtml(c.bgColor || "#8adcde")}"></div>
            <div class="field"><label>글자색</label><input type="text" class="adm-input sc-fg" value="${escapeHtml(c.textColor || "#273d40")}"></div>
          </div>
          <div class="field">
            <label>우측 하단 일러스트/이미지</label>
            <div class="img-picker-row">
              <input type="text" class="adm-input sc-img" value="${escapeHtml(c.img || "")}">
              <label class="adm-btn outline sm file-btn">업로드<input type="file" class="sc-file" accept="image/*" hidden></label>
            </div>
          </div>
        </div>
      `;
    }).join("");

    sideContainer.querySelectorAll("[data-side-card]").forEach(card => {
      bindImageUploadInput(card.querySelector(".sc-file"), url => {
        card.querySelector(".sc-img").value = url;
      });
    });

    const strip = hero.strip || {};
    document.getElementById("hero-strip-enabled").checked = strip.enabled !== false;
    document.getElementById("hero-strip-main-input").value = strip.mainText || "";
    document.getElementById("hero-strip-price-input").value = strip.priceBadge || "";
    document.getElementById("hero-strip-sub-input").value = strip.subText || "";
    document.getElementById("hero-strip-href-input").value = strip.href || "#plans";
  }

  async function saveSiteConfig(successMessage) {
    state.siteConfig.updatedAt = new Date().toISOString();
    persistLocalMirror();
    try {
      const res = await apiFetch("/api/admin/config", {
        method: "PUT",
        body: JSON.stringify({ siteConfig: state.siteConfig })
      });
      if (res.siteConfig) {
        state.siteConfig = res.siteConfig;
        persistLocalMirror();
      }
    } catch {
      // Saved to local mirror
    }
    showToast(successMessage || "설정이 저장되어 홈페이지에 즉시 반영되었습니다.");
  }

  // ==================== 4. TOP BAR & POPUPS EDITOR ====================
  function bindColorPair(colorId, hexId, onChange) {
    const cEl = document.getElementById(colorId);
    const hEl = document.getElementById(hexId);
    cEl.addEventListener("input", () => {
      hEl.value = cEl.value;
      if (onChange) onChange();
    });
    hEl.addEventListener("input", () => {
      if (/^#[0-9a-fA-F]{6}$/.test(hEl.value.trim())) {
        cEl.value = hEl.value.trim();
      }
      if (onChange) onChange();
    });
  }

  function updateTopBarPreview() {
    const pv = document.getElementById("topbar-live-preview");
    const bg = document.getElementById("topbar-bg-hex").value || "#3e2723";
    const fg = document.getElementById("topbar-text-hex").value || "#fff8f4";
    const bBg = document.getElementById("topbar-badge-bg-hex").value || "#e85e85";
    const bFg = document.getElementById("topbar-badge-fg-hex").value || "#ffffff";
    const badge = document.getElementById("topbar-badge").value.trim();
    const text = document.getElementById("topbar-text").value.trim();
    const cta = document.getElementById("topbar-cta-text").value.trim();

    pv.style.background = bg;
    pv.style.color = fg;
    pv.innerHTML = `
      ${badge ? `<span style="background:${escapeHtml(bBg)};color:${escapeHtml(bFg)};padding:2px 9px;border-radius:999px;font-size:11.5px;font-weight:700">${escapeHtml(badge)}</span>` : ""}
      <span>${escapeHtml(text || "상단 가로 바 배너 미리보기 문구입니다.")}</span>
      ${cta ? `<strong style="text-decoration:underline;font-size:12.5px">${escapeHtml(cta)}</strong>` : ""}
    `;
  }

  function renderPopupsEditor() {
    const tb = state.siteConfig.topBar || {};
    document.getElementById("topbar-enabled").checked = tb.enabled !== false;
    document.getElementById("topbar-badge").value = tb.badge || "";
    document.getElementById("topbar-text").value = tb.text || "";
    document.getElementById("topbar-cta-text").value = tb.ctaText || "";
    document.getElementById("topbar-cta-action").value = tb.ctaAction || "#plans";
    document.getElementById("topbar-dismissible").checked = tb.dismissible !== false;

    const setColor = (cId, hId, val) => {
      document.getElementById(hId).value = val;
      if (/^#[0-9a-fA-F]{6}$/.test(val)) document.getElementById(cId).value = val;
    };
    setColor("topbar-bg-color", "topbar-bg-hex", tb.bgColor || "#3e2723");
    setColor("topbar-text-color", "topbar-text-hex", tb.textColor || "#fff8f4");
    setColor("topbar-badge-bg", "topbar-badge-bg-hex", tb.badgeBgColor || "#e85e85");
    setColor("topbar-badge-fg", "topbar-badge-fg-hex", tb.badgeTextColor || "#ffffff");
    updateTopBarPreview();

    renderPopupCardsList();
  }

  function renderPopupCardsList() {
    const popups = state.siteConfig.popups || [];
    const listEl = document.getElementById("popups-editor-list");
    const presetOpts = `<option value="">프리셋 이미지 선택...</option>` +
      ASSET_PRESETS.map(p => `<option value="${escapeHtml(p.url)}">${escapeHtml(p.label)}</option>`).join("");

    listEl.innerHTML = popups.map((p, idx) => `
      <div class="sub-editor-card" data-popup-idx="${idx}">
        <div class="sub-card-top">
          <div style="display:flex;align-items:center;gap:12px">
            <strong>팝업 #${idx + 1} (${escapeHtml(p.title ? p.title.split("\n")[0] : "제목 없음")})</strong>
            <label class="switch-label">
              <input type="checkbox" class="pp-enabled" ${p.enabled ? "checked" : ""}>
              <span>활성 노출</span>
            </label>
          </div>
          <button type="button" class="adm-btn danger sm" data-remove-popup="${idx}">팝업 삭제</button>
        </div>

        <div class="form-grid-4">
          <div class="field">
            <label>상단 카테고리 뱃지</label>
            <input type="text" class="adm-input pp-badge" value="${escapeHtml(p.badge || "")}" placeholder="예: 특별 프로모션">
          </div>
          <div class="field">
            <label>화면 노출 위치</label>
            <select class="adm-select pp-pos">
              <option value="left" ${p.position === "left" ? "selected" : ""}>좌측 상단</option>
              <option value="center" ${p.position === "center" ? "selected" : ""}>화면 정중앙</option>
              <option value="right" ${p.position === "right" ? "selected" : ""}>우측 상단</option>
            </select>
          </div>
          <div class="field">
            <label>가로 너비(px)</label>
            <input type="number" class="adm-input pp-width" min="280" max="640" value="${Number(p.width) || 400}">
          </div>
          <div class="field check-align">
            <label class="switch-label">
              <input type="checkbox" class="pp-once" ${p.showOncePerDay !== false ? "checked" : ""}>
              <span>'오늘 하루 안보기' 제공</span>
            </label>
          </div>
        </div>

        <div class="form-grid-2">
          <div class="field">
            <label>팝업 제목 (줄바꿈 지원)</label>
            <textarea class="adm-textarea pp-title" rows="2">${escapeHtml(p.title || "")}</textarea>
          </div>
          <div class="field">
            <label>팝업 본문 설명</label>
            <textarea class="adm-textarea pp-body" rows="2">${escapeHtml(p.body || "")}</textarea>
          </div>
        </div>

        <div class="form-grid-3">
          <div class="field">
            <label>상단 이미지 (비워두면 텍스트형 팝업)</label>
            <input type="text" class="adm-input pp-img" value="${escapeHtml(p.imageUrl || "")}" placeholder="이미지 URL 또는 업로드">
            <div class="img-picker-row">
              <select class="adm-select sm pp-img-preset">${presetOpts}</select>
              <label class="adm-btn outline sm file-btn">업로드<input type="file" class="pp-img-file" accept="image/*" hidden></label>
            </div>
          </div>
          <div class="field">
            <label>하단 CTA 버튼명 &amp; 동작</label>
            <input type="text" class="adm-input pp-cta-text" value="${escapeHtml(p.ctaText || "")}" placeholder="예: 무료 설치 상담 신청">
            <input type="text" class="adm-input pp-cta-action" list="cta-action-suggestions" value="${escapeHtml(p.ctaAction || "modal:consult")}" placeholder="modal:consult 또는 URL" style="margin-top:5px">
          </div>
          <div class="field">
            <label>노출 기간 (시작일 ~ 종료일)</label>
            <input type="date" class="adm-input pp-start" value="${escapeHtml(p.startDate || "2026-01-01")}">
            <input type="date" class="adm-input pp-end" value="${escapeHtml(p.endDate || "2027-12-31")}" style="margin-top:5px">
          </div>
        </div>
      </div>
    `).join("") || `<p style="color:#777;padding:12px">등록된 팝업이 없습니다. 우측 상단 [+ 새 팝업 추가] 버튼을 눌러 생성하세요.</p>`;

    listEl.querySelectorAll("[data-popup-idx]").forEach(card => {
      const idx = Number(card.dataset.popupIdx);
      const imgIn = card.querySelector(".pp-img");
      const preset = card.querySelector(".pp-img-preset");
      preset.addEventListener("change", () => {
        if (preset.value) imgIn.value = preset.value;
      });
      bindImageUploadInput(card.querySelector(".pp-img-file"), url => {
        imgIn.value = url;
      });
      card.querySelector("[data-remove-popup]").addEventListener("click", () => {
        syncPopupsFromDom();
        state.siteConfig.popups.splice(idx, 1);
        renderPopupCardsList();
      });
    });
  }

  function syncPopupsFromDom() {
    const cards = [...document.querySelectorAll("#popups-editor-list [data-popup-idx]")];
    state.siteConfig.popups = cards.map((card, idx) => {
      const existing = (state.siteConfig.popups && state.siteConfig.popups[idx]) || {};
      return {
        id: existing.id || "popup-" + Date.now() + "-" + idx,
        enabled: card.querySelector(".pp-enabled").checked,
        badge: card.querySelector(".pp-badge").value.trim(),
        position: card.querySelector(".pp-pos").value,
        width: Number(card.querySelector(".pp-width").value) || 400,
        showOncePerDay: card.querySelector(".pp-once").checked,
        title: card.querySelector(".pp-title").value.trim(),
        body: card.querySelector(".pp-body").value.trim(),
        imageUrl: card.querySelector(".pp-img").value.trim(),
        ctaText: card.querySelector(".pp-cta-text").value.trim(),
        ctaAction: card.querySelector(".pp-cta-action").value.trim() || "modal:consult",
        startDate: card.querySelector(".pp-start").value,
        endDate: card.querySelector(".pp-end").value
      };
    });
  }

  // ==================== 5. LANDING PAGE CLONING ====================
  function renderLandingsTab() {
    const visits = state.visits || [];
    const consults = state.consults || [];
    const origin = location.origin;

    function calcStats(slug) {
      const pv = visits.filter(v => (v.landingSlug || "main") === slug).length;
      const cv = consults.filter(c => (c.landingSlug || "main") === slug).length;
      const rate = pv > 0 ? ((cv / pv) * 100).toFixed(1) + "%" : "0.0%";
      return { pv, cv, rate };
    }

    const mainStat = calcStats("main");
    const rows = [
      `<tr style="background:#fdf8fa">
        <td>
          <strong>🏠 기본 메인 홈페이지 (원본)</strong><br>
          <small style="color:#6e656a">기본 도메인 루트 랜딩페이지</small>
        </td>
        <td><code>${escapeHtml(origin)}/</code></td>
        <td><span class="st-badge st-completed">기본 운영중</span></td>
        <td><strong>${mainStat.pv}</strong></td>
        <td><strong>${mainStat.cv}</strong></td>
        <td><strong>${mainStat.rate}</strong></td>
        <td>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button type="button" class="adm-btn outline sm" data-copy-url="${escapeHtml(origin + "/")}">URL 복사</button>
            <a href="/" target="_blank" rel="noopener" class="adm-btn outline sm">열기 ↗</a>
            <button type="button" class="adm-btn primary sm" data-clone-from="main">이 페이지 복제</button>
          </div>
        </td>
      </tr>`
    ];

    (state.landings || []).forEach(lp => {
      const st = calcStats(lp.slug);
      const cleanUrl = `${origin}/l/${lp.slug}`;
      const queryUrl = `${origin}/?lp=${lp.slug}`;
      const isEditing = editingLandingId === lp.id;
      rows.push(`<tr ${isEditing ? 'style="background:#fff4f8"' : ""}>
        <td>
          <strong>📑 ${escapeHtml(lp.name)}</strong><br>
          <small style="color:#6e656a">${escapeHtml(lp.memo || "캠페인 복제 랜딩페이지")}</small>
        </td>
        <td>
          <div><code>/l/${escapeHtml(lp.slug)}</code></div>
          <small style="color:#6e656a">호환: <code>/?lp=${escapeHtml(lp.slug)}</code></small>
        </td>
        <td>
          <span class="st-badge ${lp.status === "active" ? "st-completed" : "st-canceled"}">
            ${lp.status === "active" ? "운영중" : "비공개 초안"}
          </span>
        </td>
        <td><strong>${st.pv}</strong></td>
        <td><strong>${st.cv}</strong></td>
        <td><strong style="color:#8c405b">${st.rate}</strong></td>
        <td>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button type="button" class="adm-btn outline sm" data-copy-url="${escapeHtml(cleanUrl)}">클린 URL 복사</button>
            <button type="button" class="adm-btn outline sm" data-copy-url="${escapeHtml(queryUrl)}">쿼리 URL 복사</button>
            <a href="/l/${encodeURIComponent(lp.slug)}?preview=1" target="_blank" rel="noopener" class="adm-btn outline sm">미리보기 ↗</a>
            <button type="button" class="adm-btn primary sm" data-edit-lp="${escapeHtml(lp.id)}">맞춤 배너·문구 편집</button>
            <button type="button" class="adm-btn outline sm" data-clone-from="${escapeHtml(lp.slug)}">재복제</button>
            <button type="button" class="adm-btn danger sm" data-del-lp="${escapeHtml(lp.id)}">삭제</button>
          </div>
        </td>
      </tr>`);
    });

    const tbody = document.querySelector("#landings-table tbody");
    tbody.innerHTML = rows.join("");

    tbody.querySelectorAll("[data-copy-url]").forEach(btn => {
      btn.addEventListener("click", () => {
        navigator.clipboard.writeText(btn.dataset.copyUrl).then(() => {
          showToast(`클립보드에 복사되었습니다: ${btn.dataset.copyUrl}`);
        });
      });
    });

    tbody.querySelectorAll("[data-clone-from]").forEach(btn => {
      btn.addEventListener("click", () => openCloneModal(btn.dataset.cloneFrom));
    });

    tbody.querySelectorAll("[data-edit-lp]").forEach(btn => {
      btn.addEventListener("click", () => {
        editingLandingId = btn.dataset.editLp;
        renderLandingsTab();
        renderLandingDetailEditor();
      });
    });

    tbody.querySelectorAll("[data-del-lp]").forEach(btn => {
      btn.addEventListener("click", async () => {
        const lp = state.landings.find(l => l.id === btn.dataset.delLp);
        if (!lp || !confirm(`[${lp.name}] 복제 랜딩페이지를 삭제하시겠습니까?`)) return;
        try {
          await apiFetch(`/api/admin/landings/${encodeURIComponent(lp.id)}`, { method: "DELETE" });
        } catch {
          // Offline fallback
        }
        state.landings = state.landings.filter(l => l.id !== lp.id);
        if (editingLandingId === lp.id) editingLandingId = null;
        persistLocalMirror();
        renderLandingsTab();
        renderLandingDetailEditor();
        showToast("복제 랜딩페이지가 삭제되었습니다.");
      });
    });

    renderLandingDetailEditor();
  }

  function openCloneModal(defaultSourceSlug) {
    const sel = document.getElementById("clone-source-select");
    sel.innerHTML = `<option value="main">기본 메인 홈페이지 (현재 설정 복제)</option>` +
      (state.landings || []).map(l => `<option value="${escapeHtml(l.slug)}">복제본: ${escapeHtml(l.name)} (/l/${escapeHtml(l.slug)})</option>`).join("");
    sel.value = defaultSourceSlug || "main";
    document.getElementById("form-clone-landing").reset();
    sel.value = defaultSourceSlug || "main";
    document.getElementById("modal-clone-landing").showModal();
  }

  function renderLandingDetailEditor() {
    const editorEl = document.getElementById("landing-detail-editor");
    const lp = (state.landings || []).find(l => l.id === editingLandingId);
    if (!lp) {
      editorEl.hidden = true;
      return;
    }
    editorEl.hidden = false;
    const ov = lp.overrides || {};
    const tb = ov.topBar || JSON.parse(JSON.stringify(state.siteConfig.topBar));
    const hero = ov.hero || JSON.parse(JSON.stringify(state.siteConfig.hero));

    editorEl.innerHTML = `
      <div class="card-head">
        <div>
          <h3>✏️ [${escapeHtml(lp.name)}] 전용 맞춤 설정 편집</h3>
          <p>이 복제 랜딩페이지(<code>/l/${escapeHtml(lp.slug)}</code>)에만 독립적으로 노출될 문구·띠배너·히어로 3종 배너를 수정합니다.</p>
        </div>
        <div style="display:flex;gap:8px">
          <button type="button" id="lp-close-editor" class="adm-btn outline sm">편집 닫기</button>
          <button type="button" id="lp-save-editor" class="adm-btn primary sm">이 랜딩페이지 저장</button>
        </div>
      </div>

      <div class="form-grid-4">
        <div class="field"><label>랜딩 관리 이름</label><input type="text" id="lpe-name" class="adm-input" value="${escapeHtml(lp.name)}"></div>
        <div class="field"><label>슬러그 코드</label><input type="text" id="lpe-slug" class="adm-input" value="${escapeHtml(lp.slug)}"></div>
        <div class="field">
          <label>운영 상태</label>
          <select id="lpe-status" class="adm-select">
            <option value="active" ${lp.status === "active" ? "selected" : ""}>운영중 (공개)</option>
            <option value="draft" ${lp.status === "draft" ? "selected" : ""}>비공개 초안</option>
          </select>
        </div>
        <div class="field"><label>캠페인 메모</label><input type="text" id="lpe-memo" class="adm-input" value="${escapeHtml(lp.memo || "")}"></div>
      </div>

      <div class="form-grid-4 mt-12">
        <div class="field"><label>브라우저 탭 제목 (&lt;title&gt;)</label><input type="text" id="lpe-pagetitle" class="adm-input" value="${escapeHtml(ov.pageTitle || "")}"></div>
        <div class="field"><label>상단 헤더 CTA 버튼명</label><input type="text" id="lpe-headcta" class="adm-input" value="${escapeHtml(ov.headCtaText || "설치 상담")}"></div>
        <div class="field"><label>전용 대표 전화번호</label><input type="text" id="lpe-phone" class="adm-input" value="${escapeHtml(ov.phoneOverride || state.siteConfig.footer.phone || "1600-7835")}"></div>
        <div class="field"><label>하단 상담 섹션 헤드라인</label><input type="text" id="lpe-consult-head" class="adm-input" value="${escapeHtml((ov.consultHeadline || "").replace(/\n/g, " / "))}"></div>
      </div>

      <div class="sub-editor-card mt-12">
        <div class="sub-card-top">
          <strong>이 랜딩 전용 상단 가로 띠배너</strong>
          <label class="switch-label"><input type="checkbox" id="lpe-tb-enabled" ${tb.enabled !== false ? "checked" : ""}><span>노출</span></label>
        </div>
        <div class="form-grid-4">
          <div class="field"><label>뱃지</label><input type="text" id="lpe-tb-badge" class="adm-input" value="${escapeHtml(tb.badge || "")}"></div>
          <div class="field span-2"><label>배너 문구</label><input type="text" id="lpe-tb-text" class="adm-input" value="${escapeHtml(tb.text || "")}"></div>
          <div class="field"><label>배경색</label><input type="text" id="lpe-tb-bg" class="adm-input" value="${escapeHtml(tb.bgColor || "#5b2c46")}"></div>
        </div>
      </div>

      <div class="mt-12">
        <h4 style="margin-bottom:10px;font-size:14.5px">이 랜딩 전용 히어로 배너 3종</h4>
        <div id="lpe-hero-slides" class="hero-slides-grid"></div>
      </div>
    `;

    buildHeroSlidesForm(document.getElementById("lpe-hero-slides"), (hero.slides || []).slice(0, 3), "lpe");
    editorEl.scrollIntoView({ behavior: "smooth", block: "nearest" });

    document.getElementById("lp-close-editor").onclick = () => {
      editingLandingId = null;
      renderLandingsTab();
    };

    document.getElementById("lp-save-editor").onclick = async () => {
      const updatedSlides = collectHeroSlidesFromDom(document.getElementById("lpe-hero-slides"));
      const payload = {
        name: document.getElementById("lpe-name").value.trim() || lp.name,
        slug: document.getElementById("lpe-slug").value.trim().toLowerCase().replace(/[^a-z0-9-_]/g, "-") || lp.slug,
        status: document.getElementById("lpe-status").value,
        memo: document.getElementById("lpe-memo").value.trim(),
        overrides: {
          ...ov,
          pageTitle: document.getElementById("lpe-pagetitle").value.trim(),
          headCtaText: document.getElementById("lpe-headcta").value.trim(),
          phoneOverride: document.getElementById("lpe-phone").value.trim(),
          consultHeadline: document.getElementById("lpe-consult-head").value.replace(/\s*\/\s*/g, "\n").trim(),
          topBar: {
            ...tb,
            enabled: document.getElementById("lpe-tb-enabled").checked,
            badge: document.getElementById("lpe-tb-badge").value.trim(),
            text: document.getElementById("lpe-tb-text").value.trim(),
            bgColor: document.getElementById("lpe-tb-bg").value.trim()
          },
          hero: {
            ...hero,
            slides: updatedSlides
          }
        }
      };

      try {
        const res = await apiFetch(`/api/admin/landings/${encodeURIComponent(lp.id)}`, {
          method: "PUT",
          body: JSON.stringify(payload)
        });
        const idx = state.landings.findIndex(item => item.id === lp.id);
        if (idx !== -1 && res.landing) state.landings[idx] = res.landing;
      } catch (err) {
        if (err.status === 409) {
          alert(err.message);
          return;
        }
        const idx = state.landings.findIndex(item => item.id === lp.id);
        if (idx !== -1) state.landings[idx] = { ...lp, ...payload, updatedAt: new Date().toISOString() };
      }
      persistLocalMirror();
      renderLandingsTab();
      showToast(`[${payload.name}] 랜딩 설정이 저장되었습니다.`);
    };
  }

  // ==================== 6. DETAILED ANALYTICS ====================
  function initDefaultAnalyticsDates() {
    const end = getKstTodayStr();
    const startObj = new Date(Date.now() + 9 * 3600000 - 6 * 86400000);
    const start = startObj.toISOString().slice(0, 10);
    document.getElementById("analytics-start-date").value = start;
    document.getElementById("analytics-end-date").value = end;
  }

  function getFilteredVisits() {
    const start = document.getElementById("analytics-start-date").value;
    const end = document.getElementById("analytics-end-date").value;
    const lpFilter = document.getElementById("analytics-landing-filter").value || "all";
    const incSample = document.getElementById("analytics-include-sample").checked;

    return (state.visits || []).filter(v => {
      if (!incSample && v.isSample) return false;
      if (start && v.date < start) return false;
      if (end && v.date > end) return false;
      if (lpFilter !== "all" && (v.landingSlug || "main") !== lpFilter) return false;
      return true;
    });
  }

  function renderAnalyticsTab() {
    // Populate landing filter
    const lfSel = document.getElementById("analytics-landing-filter");
    const prevVal = lfSel.value || "all";
    lfSel.innerHTML = `<option value="all">전체 랜딩페이지</option><option value="main">메인 홈페이지</option>` +
      (state.landings || []).map(l => `<option value="${escapeHtml(l.slug)}">${escapeHtml(l.name)}</option>`).join("");
    lfSel.value = prevVal;

    const visits = getFilteredVisits();
    const pv = visits.length;
    const uniqueIps = new Set(visits.map(v => v.ip)).size;
    const convCount = visits.filter(v => v.converted).length;
    const telCount = visits.filter(v => v.telClicked).length;
    const convRate = pv > 0 ? ((convCount / pv) * 100).toFixed(1) : "0.0";

    const chCounts = { naver: 0, google: 0, kakao: 0, social: 0, direct: 0, referral: 0 };
    const chConv = { naver: 0, google: 0, kakao: 0, social: 0, direct: 0, referral: 0 };
    visits.forEach(v => {
      const k = chCounts[v.channel] !== undefined ? v.channel : "referral";
      chCounts[k]++;
      if (v.converted) chConv[k]++;
    });

    const topChEntry = Object.entries(chCounts).sort((a, b) => b[1] - a[1])[0];
    const topChLabel = topChEntry && topChEntry[1] > 0 ? `${CHANNEL_META[topChEntry[0]].label} (${topChEntry[1]}건)` : "-";

    document.getElementById("analytics-kpi-grid").innerHTML = `
      <div class="stat-card accent">
        <span class="stat-label">선택 기간 페이지뷰 (PV)</span>
        <strong class="stat-value">${pv.toLocaleString()}회</strong>
        <span class="stat-meta">실시간 유입 포함 집계</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">순방문자 (고유 IP 기준 UV)</span>
        <strong class="stat-value">${uniqueIps.toLocaleString()}명</strong>
        <span class="stat-meta">1인당 평균 ${uniqueIps ? (pv / uniqueIps).toFixed(1) : "0.0"}회 열람</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">상담 전환수 · 전환율</span>
        <strong class="stat-value">${convCount}건 <small style="font-size:15px;color:#8c405b">(${convRate}%)</small></strong>
        <span class="stat-meta">온라인 폼 접수 완료 기준</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">전화 상담 클릭수</span>
        <strong class="stat-value">${telCount}건</strong>
        <span class="stat-meta">대표번호 발신 버튼 클릭</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">최다 유입 채널</span>
        <strong class="stat-value" style="font-size:21px">${escapeHtml(topChLabel)}</strong>
        <span class="stat-meta">유입경로 자동 분류 기준</span>
      </div>
    `;

    // Build daily buckets
    const dayMap = new Map();
    const startStr = document.getElementById("analytics-start-date").value;
    const endStr = document.getElementById("analytics-end-date").value;
    if (startStr && endStr && startStr <= endStr) {
      let cur = new Date(startStr + "T00:00:00Z");
      const last = new Date(endStr + "T00:00:00Z");
      let guard = 0;
      while (cur <= last && guard < 62) {
        const dStr = cur.toISOString().slice(0, 10);
        dayMap.set(dStr, { date: dStr, pv: 0, ips: new Set(), naver: 0, google: 0, kakao: 0, social: 0, direct: 0, referral: 0, tel: 0, conv: 0 });
        cur = new Date(cur.getTime() + 86400000);
        guard++;
      }
    }

    visits.forEach(v => {
      if (!dayMap.has(v.date)) {
        dayMap.set(v.date, { date: v.date, pv: 0, ips: new Set(), naver: 0, google: 0, kakao: 0, social: 0, direct: 0, referral: 0, tel: 0, conv: 0 });
      }
      const bucket = dayMap.get(v.date);
      bucket.pv++;
      bucket.ips.add(v.ip);
      const ch = bucket[v.channel] !== undefined ? v.channel : "referral";
      bucket[ch]++;
      if (v.telClicked) bucket.tel++;
      if (v.converted) bucket.conv++;
    });

    const sortedDays = [...dayMap.values()].sort((a, b) => a.date.localeCompare(b.date));
    const maxDayPv = Math.max(1, ...sortedDays.map(d => d.pv));

    const chartBox = document.getElementById("daily-trend-chart");
    chartBox.innerHTML = sortedDays.length > 0 ? sortedDays.map(d => {
      const hPv = Math.max(4, Math.round((d.pv / maxDayPv) * 145));
      const hCv = d.conv > 0 ? Math.max(8, Math.round((d.conv / maxDayPv) * 145)) : 0;
      return `
        <div class="day-col" title="${d.date}: 방문 ${d.pv}회 / 고유IP ${d.ips.size}명 / 상담전환 ${d.conv}건">
          <span class="day-num">${d.pv}</span>
          <div class="day-bars">
            <div class="day-bar-pv" style="height:${hPv}px"></div>
            ${hCv > 0 ? `<div class="day-bar-cv" style="height:${hCv}px"></div>` : ""}
          </div>
          <span class="day-lbl">${d.date.slice(5)}</span>
        </div>
      `;
    }).join("") : `<p style="color:#777;margin:auto">선택 기간에 데이터가 없습니다.</p>`;

    // Channel breakdown bars
    const chBox = document.getElementById("channel-breakdown-box");
    chBox.innerHTML = Object.entries(CHANNEL_META).map(([key, meta]) => {
      const count = chCounts[key] || 0;
      const pct = pv > 0 ? ((count / pv) * 100).toFixed(1) : "0.0";
      const cv = chConv[key] || 0;
      return `
        <div class="ch-row">
          <div class="ch-row-top">
            <span><span class="ch-badge ${meta.cls}">${meta.label}</span></span>
            <span><strong>${count}건</strong> (${pct}%) · 전환 ${cv}건</span>
          </div>
          <div class="ch-track"><div class="ch-fill" style="width:${pct}%;background:${meta.color}"></div></div>
        </div>
      `;
    }).join("");

    // Daily x Channel Matrix Table (newest date first)
    const matrixBody = document.querySelector("#daily-channel-matrix tbody");
    matrixBody.innerHTML = sortedDays.slice().reverse().map(d => {
      const rate = d.pv > 0 ? ((d.conv / d.pv) * 100).toFixed(1) + "%" : "-";
      return `<tr>
        <td><strong>${d.date}</strong></td>
        <td><strong>${d.pv}</strong></td>
        <td>${d.ips.size}</td>
        <td>${d.naver}</td>
        <td>${d.google}</td>
        <td>${d.kakao}</td>
        <td>${d.social}</td>
        <td>${d.direct}</td>
        <td>${d.referral}</td>
        <td>${d.tel}</td>
        <td><strong style="color:#8c405b">${d.conv}건 (${rate})</strong></td>
      </tr>`;
    }).join("") || `<tr><td colspan="11" style="text-align:center;color:#777">집계 데이터가 없습니다.</td></tr>`;

    // Top Referrers & UTM Campaigns
    const refCounts = {};
    visits.forEach(v => {
      const label = v.utmCampaign
        ? `${v.referrerDomain || "(직접)"} · utm:${v.utmCampaign}`
        : (v.referrerDomain || "(직접 유입)");
      refCounts[label] = (refCounts[label] || 0) + 1;
    });
    document.getElementById("top-referrers-list").innerHTML =
      Object.entries(refCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 7)
        .map(([k, cnt]) => `<div class="rank-item"><span>${escapeHtml(k)}</span><strong>${cnt}건</strong></div>`)
        .join("") || `<p style="color:#777">데이터 없음</p>`;

    // Device / OS / Browser breakdown
    const envCounts = {};
    visits.forEach(v => {
      const k = `${v.device || "Desktop"} · ${v.os || "기타"} · ${v.browser || "기타"}`;
      envCounts[k] = (envCounts[k] || 0) + 1;
    });
    document.getElementById("device-env-list").innerHTML =
      Object.entries(envCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 7)
        .map(([k, cnt]) => `<div class="rank-item"><span>${escapeHtml(k)}</span><strong>${cnt}건 (${pv ? Math.round((cnt / pv) * 100) : 0}%)</strong></div>`)
        .join("") || `<p style="color:#777">데이터 없음</p>`;

    // Frequent IPs & Peak Hours
    const ipCounts = {};
    visits.forEach(v => {
      ipCounts[v.ip || "-"] = (ipCounts[v.ip || "-"] || 0) + 1;
    });
    document.getElementById("hour-ip-list").innerHTML =
      Object.entries(ipCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 7)
        .map(([ip, cnt]) => `<div class="rank-item"><span><code>${escapeHtml(ip)}</code></span><strong>${cnt}회 접속</strong></div>`)
        .join("") || `<p style="color:#777">데이터 없음</p>`;

    renderVisitLogsTable(visits);
  }

  function renderVisitLogsTable(visits) {
    const q = (document.getElementById("visit-log-search").value || "").trim().toLowerCase();
    const filtered = visits.filter(v => {
      if (!q) return true;
      const hay = [v.ip, v.referrer, v.referrerDomain, v.utmSource, v.utmMedium, v.utmCampaign, v.landingName, v.device, v.os, v.browser].join(" ").toLowerCase();
      return hay.includes(q);
    });

    const tbody = document.querySelector("#visits-log-table tbody");
    tbody.innerHTML = filtered.slice(0, 200).map(v => {
      const ch = CHANNEL_META[v.channel] || CHANNEL_META.direct;
      const utmTag = [v.utmSource, v.utmMedium, v.utmCampaign].filter(Boolean).join(" / ");
      const actionBadges = [];
      if (v.converted) actionBadges.push(`<span class="st-badge st-completed">상담완료</span>`);
      if (v.telClicked) actionBadges.push(`<span class="st-badge st-in_progress">전화클릭</span>`);
      if (!actionBadges.length) actionBadges.push(`<span style="color:#888;font-size:12px">일반열람</span>`);

      return `<tr>
        <td>
          ${escapeHtml(formatDateTime(v.timestamp))}
          ${v.isSample ? `<small style="color:#999;display:block">샘플</small>` : ""}
        </td>
        <td><code>${escapeHtml(v.ip)}</code></td>
        <td><span class="ch-badge ${ch.cls}">${ch.label}</span></td>
        <td style="max-width:290px">
          <div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${escapeHtml(v.referrer || "(직접 유입)")}">
            ${escapeHtml(v.referrer || "(직접 유입)")}
          </div>
          ${utmTag ? `<small style="color:#7c3552">UTM: ${escapeHtml(utmTag)}</small>` : ""}
        </td>
        <td>${escapeHtml(v.landingName || "메인 홈페이지")}</td>
        <td>${escapeHtml(v.device)} · ${escapeHtml(v.os)} · ${escapeHtml(v.browser)}</td>
        <td>${escapeHtml(v.screen || "-")}</td>
        <td>${actionBadges.join(" ")}</td>
      </tr>`;
    }).join("") || `<tr><td colspan="8" style="text-align:center;padding:24px;color:#777">조회된 방문 로그가 없습니다.</td></tr>`;
  }

  // ==================== 7. FOOTER & TERMS EDITOR ====================
  function renderFooterEditor() {
    const f = state.siteConfig.footer || {};
    const fields = [
      "brandName", "brandSlogan", "phone", "hours", "emergencyNote",
      "companyName", "ceo", "bizNumber", "telecomNumber", "address",
      "email", "privacyOfficer", "copyright", "adminShortcutLabel",
      "termsText", "privacyText"
    ];
    fields.forEach(key => {
      const el = document.getElementById("foot-" + key);
      if (el) el.value = f[key] !== undefined ? f[key] : "";
    });
    document.getElementById("foot-certBadges").value = Array.isArray(f.certBadges) ? f.certBadges.join("\n") : "";
    document.getElementById("foot-showAdminShortcut").checked = f.showAdminShortcut !== false;
    renderSnsLinksEditor();
  }

  function renderSnsLinksEditor() {
    const snsLinks = (state.siteConfig.footer && state.siteConfig.footer.snsLinks) || [];
    const container = document.getElementById("foot-sns-editor");
    container.innerHTML = snsLinks.map((item, idx) => `
      <div class="sub-editor-card" data-sns-idx="${idx}" style="padding:12px 14px">
        <div style="display:grid;grid-template-columns:1fr 1.6fr auto auto;gap:10px;align-items:center">
          <input type="text" class="adm-input sns-label" value="${escapeHtml(item.label || "")}" placeholder="버튼명 (예: 공식 블로그)">
          <input type="text" class="adm-input sns-url" value="${escapeHtml(item.url || "")}" placeholder="이동 URL (https://... 또는 #contact)">
          <label class="switch-label"><input type="checkbox" class="sns-enabled" ${item.enabled !== false ? "checked" : ""}><span>노출</span></label>
          <button type="button" class="adm-btn danger sm" data-del-sns="${idx}">삭제</button>
        </div>
      </div>
    `).join("") || `<p style="color:#777">등록된 SNS/채널 링크가 없습니다.</p>`;

    container.querySelectorAll("[data-del-sns]").forEach(btn => {
      btn.addEventListener("click", () => {
        syncSnsFromDom();
        state.siteConfig.footer.snsLinks.splice(Number(btn.dataset.delSns), 1);
        renderSnsLinksEditor();
      });
    });
  }

  function syncSnsFromDom() {
    state.siteConfig.footer.snsLinks = [...document.querySelectorAll("#foot-sns-editor [data-sns-idx]")].map(row => ({
      label: row.querySelector(".sns-label").value.trim(),
      url: row.querySelector(".sns-url").value.trim(),
      enabled: row.querySelector(".sns-enabled").checked
    }));
  }

  function renderAll() {
    renderDashboard();
    renderConsultsTab();
    renderHeroEditor();
    renderPopupsEditor();
    renderLandingsTab();
    renderAnalyticsTab();
    renderFooterEditor();
  }

  // CSV Export Helper (with UTF-8 BOM for Korean Excel)
  function downloadCsv(filename, headers, rows) {
    const csvLine = arr => arr.map(cell => `"${String(cell == null ? "" : cell).replace(/"/g, '""')}"`).join(",");
    const content = "\uFEFF" + [csvLine(headers), ...rows.map(csvLine)].join("\r\n");
    const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  // ==================== EVENT BINDINGS ====================
  document.addEventListener("DOMContentLoaded", () => {
    // Login form
    document.getElementById("admin-login-form").addEventListener("submit", async e => {
      e.preventDefault();
      const pw = document.getElementById("admin-pw-input").value;
      const errEl = document.getElementById("admin-login-err");
      const submitBtn = e.target.querySelector('[type="submit"]');
      errEl.hidden = true;
      if (submitBtn) submitBtn.disabled = true;

      try {
        try {
          const res = await apiFetch("/api/auth/login", {
            method: "POST",
            body: JSON.stringify({ password: pw })
          });
          authToken = res.token;
        } catch (err) {
          if (err.status === 401) {
            errEl.textContent = "비밀번호가 일치하지 않습니다.";
            errEl.hidden = false;
            return;
          }
          // Static / offline fallback check
          const fallbackHash = await sha256Hex("admin1234");
          const inputHash = await sha256Hex(pw);
          if (inputHash !== fallbackHash) {
            errEl.textContent = err.message || "비밀번호가 일치하지 않습니다.";
            errEl.hidden = false;
            return;
          }
          authToken = inputHash;
        }

        sessionStorage.setItem(LS_TOKEN_KEY, authToken);
        localStorage.setItem(LS_TOKEN_KEY, authToken);
        await enterAdminConsole();
        if (document.getElementById("admin-app").hidden) {
          errEl.textContent = "인증에 실패했습니다. 비밀번호를 다시 확인해 주세요.";
          errEl.hidden = false;
        }
      } catch (outerErr) {
        errEl.textContent = outerErr.message || "로그인 처리 중 오류가 발생했습니다.";
        errEl.hidden = false;
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    });

    // Sidebar navigation
    document.querySelectorAll(".nav-item[data-tab]").forEach(btn => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });
    document.querySelectorAll("[data-goto-tab]").forEach(btn => {
      btn.addEventListener("click", () => switchTab(btn.dataset.gotoTab));
    });
    document.getElementById("mobile-sidebar-toggle").addEventListener("click", () => {
      document.querySelector(".admin-sidebar").classList.toggle("open");
    });
    document.getElementById("btn-logout").addEventListener("click", logout);

    // Refresh & Backup / Restore JSON
    document.getElementById("btn-refresh-state").addEventListener("click", async () => {
      await loadAdminState();
      renderAll();
      showToast("최신 운영 데이터를 불러왔습니다.");
    });

    document.getElementById("btn-export-json").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `livon-cms-backup-${getKstTodayStr()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast("백업 JSON 파일이 다운로드되었습니다.");
    });

    document.getElementById("input-import-json").addEventListener("change", async e => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const text = await file.text();
      try {
        const parsed = JSON.parse(text);
        if (!parsed.siteConfig) throw new Error("유효한 백업 파일이 아닙니다.");
        state = {
          siteConfig: parsed.siteConfig,
          landings: parsed.landings || [],
          consults: parsed.consults || [],
          visits: parsed.visits || []
        };
        persistLocalMirror();
        await apiFetch("/api/admin/sync", { method: "POST", body: JSON.stringify(state) }).catch(() => {});
        renderAll();
        showToast("데이터 복원이 완료되었습니다.");
      } catch (err) {
        alert("복원 실패: " + err.message);
      }
      e.target.value = "";
    });

    // Save Hero
    document.getElementById("btn-save-hero").addEventListener("click", async () => {
      const slides = collectHeroSlidesFromDom(document.getElementById("hero-slides-editor"));
      const sideCards = [...document.querySelectorAll("#hero-sidecards-editor [data-side-card]")].map((card, idx) => ({
        id: `side-${idx + 1}`,
        label: card.querySelector(".sc-label").value.trim(),
        linkText: card.querySelector(".sc-link-text").value.trim(),
        title: card.querySelector(".sc-title").value.trim(),
        href: card.querySelector(".sc-href").value.trim() || "#",
        bgColor: card.querySelector(".sc-bg").value.trim(),
        textColor: card.querySelector(".sc-fg").value.trim(),
        img: card.querySelector(".sc-img").value.trim()
      }));

      state.siteConfig.hero = {
        autoplay: document.getElementById("hero-autoplay").checked,
        intervalSec: Math.max(3, Number(document.getElementById("hero-interval").value) || 6),
        slides,
        sideCards,
        strip: {
          enabled: document.getElementById("hero-strip-enabled").checked,
          mainText: document.getElementById("hero-strip-main-input").value.trim(),
          priceBadge: document.getElementById("hero-strip-price-input").value.trim(),
          subText: document.getElementById("hero-strip-sub-input").value.trim(),
          href: document.getElementById("hero-strip-href-input").value.trim() || "#plans"
        }
      };
      await saveSiteConfig("히어로 배너 3종 및 서브 배너 설정이 저장되었습니다.");
    });

    // Top bar live bindings & presets
    bindColorPair("topbar-bg-color", "topbar-bg-hex", updateTopBarPreview);
    bindColorPair("topbar-text-color", "topbar-text-hex", updateTopBarPreview);
    bindColorPair("topbar-badge-bg", "topbar-badge-bg-hex", updateTopBarPreview);
    bindColorPair("topbar-badge-fg", "topbar-badge-fg-hex", updateTopBarPreview);
    ["topbar-badge", "topbar-text", "topbar-cta-text"].forEach(id => {
      document.getElementById(id).addEventListener("input", updateTopBarPreview);
    });
    document.getElementById("topbar-cta-preset").addEventListener("change", e => {
      if (e.target.value !== "custom") {
        document.getElementById("topbar-cta-action").value = e.target.value;
      }
    });

    const TOPBAR_PRESETS = {
      espresso: ["#3e2723", "#fff8f4", "#e85e85", "#ffffff"],
      plum: ["#6e2b4b", "#ffffff", "#ffd6e5", "#511b35"],
      forest: ["#1c3d35", "#effaf6", "#4ade80", "#0f2922"],
      blush: ["#fbe8ee", "#472533", "#8c405b", "#ffffff"]
    };
    document.querySelectorAll("[data-topbar-preset]").forEach(btn => {
      btn.addEventListener("click", () => {
        const p = TOPBAR_PRESETS[btn.dataset.topbarPreset];
        if (!p) return;
        document.getElementById("topbar-bg-color").value = p[0];
        document.getElementById("topbar-bg-hex").value = p[0];
        document.getElementById("topbar-text-color").value = p[1];
        document.getElementById("topbar-text-hex").value = p[1];
        document.getElementById("topbar-badge-bg").value = p[2];
        document.getElementById("topbar-badge-bg-hex").value = p[2];
        document.getElementById("topbar-badge-fg").value = p[3];
        document.getElementById("topbar-badge-fg-hex").value = p[3];
        updateTopBarPreview();
      });
    });

    document.getElementById("btn-reset-topbar-dismiss").addEventListener("click", () => {
      Object.keys(localStorage).forEach(k => {
        if (k.startsWith("livon_hide_topbar_")) localStorage.removeItem(k);
      });
      showToast("이 브라우저의 상단 띠배너 숨김 상태가 초기화되었습니다.");
    });

    document.getElementById("btn-reset-popup-dismiss").addEventListener("click", () => {
      Object.keys(localStorage).forEach(k => {
        if (k.startsWith("livon_hide_popup_")) localStorage.removeItem(k);
      });
      showToast("이 브라우저의 팝업 '오늘 하루 안보기' 기록이 초기화되었습니다.");
    });

    document.getElementById("btn-add-popup").addEventListener("click", () => {
      syncPopupsFromDom();
      state.siteConfig.popups.unshift({
        id: "popup-" + Date.now(),
        enabled: true,
        badge: "신규 공지",
        title: "새로운 이벤트 제목을 입력하세요",
        body: "팝업 본문 내용을 입력해 주세요.",
        imageUrl: "assets/family-video-call.jpg",
        ctaText: "자세히 보기",
        ctaAction: "modal:consult",
        position: "center",
        width: 400,
        startDate: getKstTodayStr(),
        endDate: "2027-12-31",
        showOncePerDay: true
      });
      renderPopupCardsList();
    });

    document.getElementById("btn-save-popups").addEventListener("click", async () => {
      syncPopupsFromDom();
      state.siteConfig.topBar = {
        enabled: document.getElementById("topbar-enabled").checked,
        badge: document.getElementById("topbar-badge").value.trim(),
        text: document.getElementById("topbar-text").value.trim(),
        ctaText: document.getElementById("topbar-cta-text").value.trim(),
        ctaAction: document.getElementById("topbar-cta-action").value.trim() || "#plans",
        bgColor: document.getElementById("topbar-bg-hex").value.trim() || "#3e2723",
        textColor: document.getElementById("topbar-text-hex").value.trim() || "#fff8f4",
        badgeBgColor: document.getElementById("topbar-badge-bg-hex").value.trim() || "#e85e85",
        badgeTextColor: document.getElementById("topbar-badge-fg-hex").value.trim() || "#ffffff",
        dismissible: document.getElementById("topbar-dismissible").checked
      };
      await saveSiteConfig("상단 가로 띠배너 및 팝업 설정이 저장되었습니다.");
    });

    // Save Footer
    document.getElementById("btn-add-sns").addEventListener("click", () => {
      syncSnsFromDom();
      state.siteConfig.footer.snsLinks.push({ label: "새 채널", url: "https://", enabled: true });
      renderSnsLinksEditor();
    });

    document.getElementById("btn-save-footer").addEventListener("click", async () => {
      syncSnsFromDom();
      const f = state.siteConfig.footer;
      [
        "brandName", "brandSlogan", "phone", "hours", "emergencyNote",
        "companyName", "ceo", "bizNumber", "telecomNumber", "address",
        "email", "privacyOfficer", "copyright", "adminShortcutLabel",
        "termsText", "privacyText"
      ].forEach(k => {
        const el = document.getElementById("foot-" + k);
        if (el) f[k] = el.value.trim();
      });
      f.certBadges = document.getElementById("foot-certBadges").value
        .split("\n")
        .map(s => s.trim())
        .filter(Boolean);
      f.showAdminShortcut = document.getElementById("foot-showAdminShortcut").checked;
      await saveSiteConfig("하단 푸터 및 약관 정보가 저장되었습니다.");
    });

    // Consults filters, manual add, CSV export
    document.getElementById("consult-search").addEventListener("input", renderConsultsTab);
    document.getElementById("consult-landing-filter").addEventListener("change", renderConsultsTab);
    document.getElementById("btn-new-manual-consult").addEventListener("click", () => {
      document.getElementById("form-manual-consult").reset();
      document.getElementById("modal-manual-consult").showModal();
    });

    document.getElementById("form-manual-consult").addEventListener("submit", async e => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const payload = {
        name: String(fd.get("name") || "").trim(),
        phone: String(fd.get("phone") || "").trim(),
        region: String(fd.get("region") || "").trim(),
        status: String(fd.get("status") || "new"),
        assignee: String(fd.get("assignee") || "").trim() || "미배정",
        memo: String(fd.get("memo") || "").trim(),
        adminNote: String(fd.get("adminNote") || "").trim(),
        landingSlug: "main",
        landingName: "수동 등록 (전화/오프라인)",
        isAdminManual: true
      };
      try {
        const res = await apiFetch("/api/consults", { method: "POST", body: JSON.stringify(payload) });
        if (res.consult) state.consults.unshift(res.consult);
      } catch {
        const nowIso = new Date().toISOString();
        state.consults.unshift({
          id: "CS-" + getKstTodayStr().replace(/-/g, "") + "-" + Math.floor(Math.random() * 900 + 100),
          ...payload,
          channel: "direct",
          ip: "수동입력",
          device: "Admin",
          createdAt: nowIso,
          updatedAt: nowIso,
          history: [{ at: nowIso, status: payload.status, note: "어드민 수동 상담 등록" }]
        });
      }
      persistLocalMirror();
      document.getElementById("modal-manual-consult").close();
      renderConsultsTab();
      showToast("수동 상담 내역이 등록되었습니다.");
    });

    document.getElementById("btn-export-consults-csv").addEventListener("click", () => {
      const headers = ["접수번호", "접수일시", "상태", "신청자명", "연락처", "설치희망지역", "고객문의사항", "담당자", "관리자메모", "유입랜딩", "유입채널", "접속IP"];
      const rows = (state.consults || []).map(c => [
        c.id,
        formatDateTime(c.createdAt),
        (STATUS_META[c.status] || STATUS_META.new).label,
        c.name,
        c.phone,
        c.region,
        c.memo || "",
        c.assignee || "",
        c.adminNote || "",
        c.landingName || "메인 홈페이지",
        (CHANNEL_META[c.channel] || CHANNEL_META.direct).label,
        c.ip || ""
      ]);
      downloadCsv(`리본스마트케어_상담내역_${getKstTodayStr()}.csv`, headers, rows);
    });

    // Landing clone modal
    document.getElementById("btn-open-clone-modal").addEventListener("click", () => openCloneModal("main"));
    document.getElementById("form-clone-landing").addEventListener("submit", async e => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const payload = {
        sourceSlug: String(fd.get("sourceSlug") || "main"),
        name: String(fd.get("name") || "").trim(),
        slug: String(fd.get("slug") || "").trim().toLowerCase().replace(/[^a-z0-9-_]/g, "-"),
        status: String(fd.get("status") || "active"),
        memo: String(fd.get("memo") || "").trim()
      };
      if (!payload.slug || payload.slug === "main") {
        alert("유효한 영문/숫자 슬러그를 입력해 주세요.");
        return;
      }
      try {
        const res = await apiFetch("/api/admin/landings", { method: "POST", body: JSON.stringify(payload) });
        if (res.landing) {
          state.landings.unshift(res.landing);
          editingLandingId = res.landing.id;
        }
      } catch (err) {
        if (err.status === 409) {
          alert(err.message);
          return;
        }
        const nowIso = new Date().toISOString();
        const created = {
          id: "lp-" + Date.now(),
          ...payload,
          createdAt: nowIso,
          updatedAt: nowIso,
          overrides: {
            pageTitle: `리본스마트케어 | ${payload.name}`,
            headCtaText: "설치 상담",
            consultHeadline: "우리 부모님 댁에는\n어디에 두면 좋을까요?",
            phoneOverride: state.siteConfig.footer.phone,
            topBar: JSON.parse(JSON.stringify(state.siteConfig.topBar)),
            hero: JSON.parse(JSON.stringify(state.siteConfig.hero))
          }
        };
        state.landings.unshift(created);
        editingLandingId = created.id;
      }
      persistLocalMirror();
      document.getElementById("modal-clone-landing").close();
      renderLandingsTab();
      showToast(`복제 랜딩페이지 [/l/${payload.slug}]가 생성되었습니다.`);
    });

    // Analytics range & filters
    document.querySelectorAll("#analytics-range-btns button").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#analytics-range-btns button").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        const days = btn.dataset.days;
        if (days === "all") {
          document.getElementById("analytics-start-date").value = "";
          document.getElementById("analytics-end-date").value = "";
        } else {
          const n = Number(days) || 7;
          const end = getKstTodayStr();
          const startObj = new Date(Date.now() + 9 * 3600000 - (n - 1) * 86400000);
          document.getElementById("analytics-start-date").value = startObj.toISOString().slice(0, 10);
          document.getElementById("analytics-end-date").value = end;
        }
        renderAnalyticsTab();
      });
    });

    ["analytics-start-date", "analytics-end-date", "analytics-landing-filter", "analytics-include-sample"].forEach(id => {
      document.getElementById(id).addEventListener("change", renderAnalyticsTab);
    });
    document.getElementById("visit-log-search").addEventListener("input", () => {
      renderVisitLogsTable(getFilteredVisits());
    });

    document.getElementById("btn-clear-sample-visits").addEventListener("click", async () => {
      if (!confirm("미리 채워진 샘플 방문 통계 데이터를 삭제하고 실제 수집 로그만 남기시겠습니까?")) return;
      try {
        await apiFetch("/api/admin/visits?mode=samples", { method: "DELETE" });
      } catch {
        // Offline fallback
      }
      state.visits = (state.visits || []).filter(v => !v.isSample);
      persistLocalMirror();
      renderAnalyticsTab();
      showToast("샘플 방문 로그가 삭제되었습니다.");
    });

    document.getElementById("btn-export-visits-csv").addEventListener("click", () => {
      const visits = getFilteredVisits();
      const headers = ["접속일시", "일자", "접속IP", "유입채널", "유입도메인", "상세리퍼러", "UTM_Source", "UTM_Medium", "UTM_Campaign", "랜딩페이지", "디바이스", "OS", "브라우저", "해상도", "전화클릭", "상담전환"];
      const rows = visits.map(v => [
        formatDateTime(v.timestamp),
        v.date,
        v.ip,
        (CHANNEL_META[v.channel] || CHANNEL_META.direct).label,
        v.referrerDomain || "",
        v.referrer || "",
        v.utmSource || "",
        v.utmMedium || "",
        v.utmCampaign || "",
        v.landingName || "메인 홈페이지",
        v.device || "",
        v.os || "",
        v.browser || "",
        v.screen || "",
        v.telClicked ? "Y" : "N",
        v.converted ? "Y" : "N"
      ]);
      downloadCsv(`리본스마트케어_방문통계로그_${getKstTodayStr()}.csv`, headers, rows);
    });

    // Password change modal
    document.getElementById("btn-open-pw-modal").addEventListener("click", () => {
      document.getElementById("form-pw-change").reset();
      document.getElementById("modal-pw-change").showModal();
    });

    document.getElementById("form-pw-change").addEventListener("submit", async e => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const pw1 = String(fd.get("newPassword") || "");
      const pw2 = String(fd.get("confirmPassword") || "");
      if (pw1 !== pw2) {
        alert("새 비밀번호 확인이 일치하지 않습니다.");
        return;
      }
      try {
        const res = await apiFetch("/api/auth/password", {
          method: "PUT",
          body: JSON.stringify({ newPassword: pw1 })
        });
        authToken = res.token;
        sessionStorage.setItem(LS_TOKEN_KEY, authToken);
        localStorage.setItem(LS_TOKEN_KEY, authToken);
        document.getElementById("modal-pw-change").close();
        showToast("관리자 비밀번호가 변경되었습니다.");
      } catch (err) {
        alert(err.message || "비밀번호 변경 실패");
      }
    });

    // Generic dialog close buttons
    document.querySelectorAll("[data-close-dialog]").forEach(btn => {
      btn.addEventListener("click", () => {
        const d = document.getElementById(btn.dataset.closeDialog);
        if (d) d.close();
      });
    });

    // Auto-enter if valid session token exists
    if (authToken) {
      enterAdminConsole();
    }
  });
})();
