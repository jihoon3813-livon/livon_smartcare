(function () {
  const LS_CONFIG_KEY = "livon_cms_site_config";
  const LS_LANDINGS_KEY = "livon_cms_landings";
  const LS_CONSULTS_KEY = "livon_cms_consults";
  const LS_VISITS_KEY = "livon_cms_visits";
  const SS_SESSION_KEY = "livon_visitor_session";

  function getLandingSlug() {
    const pathMatch = location.pathname.match(/^\/l\/([a-zA-Z0-9-_]+)/);
    if (pathMatch && pathMatch[1]) return pathMatch[1].toLowerCase();
    const params = new URLSearchParams(location.search);
    const lp = (params.get("lp") || "").trim().toLowerCase();
    return lp || "main";
  }

  function getSessionId() {
    try {
      let sid = sessionStorage.getItem(SS_SESSION_KEY);
      if (!sid) {
        sid = "sess-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8);
        sessionStorage.setItem(SS_SESSION_KEY, sid);
      }
      return sid;
    } catch {
      return "sess-" + Date.now();
    }
  }

  function readJsonLS(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeJsonLS(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota errors
    }
  }

  function isHiddenToday(storageKey) {
    try {
      const until = Number(localStorage.getItem(storageKey) || 0);
      return until > Date.now();
    } catch {
      return false;
    }
  }

  function hideForToday(storageKey) {
    try {
      const tomorrow = Date.now() + 24 * 60 * 60 * 1000;
      localStorage.setItem(storageKey, String(tomorrow));
    } catch {
      // Ignore
    }
  }

  // Smooth anchor navigation that works cleanly even with <base href="/"> on /l/:slug
  document.addEventListener("click", event => {
    const anchor = event.target.closest('a[href^="#"]');
    if (!anchor) return;
    const hash = anchor.getAttribute("href");
    if (!hash || hash === "#") return;
    const targetEl = document.querySelector(hash);
    if (targetEl) {
      event.preventDefault();
      targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });

  function triggerAction(actionStr, triggerEl) {
    if (!actionStr) return;
    if (actionStr.startsWith("modal:")) {
      const dialogId = actionStr.slice("modal:".length).trim();
      if (typeof window.openDialog === "function") {
        window.openDialog(dialogId, triggerEl || document.body);
      } else {
        const d = document.getElementById(dialogId);
        if (d && !d.open) d.showModal();
      }
      return;
    }
    if (actionStr.startsWith("#")) {
      const target = document.querySelector(actionStr);
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      return;
    }
    if (/^https?:\/\//i.test(actionStr)) {
      window.open(actionStr, "_blank", "noopener");
      return;
    }
    window.location.href = actionStr;
  }

  function applyTopBar(topBar, slug) {
    const barEl = document.getElementById("top-promo-bar");
    if (!barEl || !topBar) return;

    const hideKey = "livon_hide_topbar_" + slug;
    if (!topBar.enabled || isHiddenToday(hideKey)) {
      barEl.hidden = true;
      return;
    }
    barEl.hidden = false;
    barEl.style.setProperty("--topbar-bg", topBar.bgColor || "#3e2723");
    barEl.style.setProperty("--topbar-fg", topBar.textColor || "#fff8f4");
    barEl.style.setProperty("--topbar-badge-bg", topBar.badgeBgColor || "#e85e85");
    barEl.style.setProperty("--topbar-badge-fg", topBar.badgeTextColor || "#ffffff");

    const badgeEl = document.getElementById("top-bar-badge");
    const textEl = document.getElementById("top-bar-text");
    const ctaEl = document.getElementById("top-bar-cta");
    const todayBtn = document.getElementById("top-bar-hide-today");
    const closeBtn = document.getElementById("top-bar-close");

    if (badgeEl) {
      badgeEl.textContent = topBar.badge || "";
      badgeEl.hidden = !topBar.badge;
    }
    if (textEl) textEl.textContent = topBar.text || "";

    if (ctaEl) {
      if (topBar.ctaText) {
        ctaEl.hidden = false;
        ctaEl.textContent = topBar.ctaText;
        ctaEl.href = topBar.ctaAction && topBar.ctaAction.startsWith("#") ? topBar.ctaAction : "#";
        ctaEl.onclick = e => {
          e.preventDefault();
          triggerAction(topBar.ctaAction || "#plans", ctaEl);
        };
      } else {
        ctaEl.hidden = true;
      }
    }

    const actionsWrap = barEl.querySelector(".top-promo-actions");
    if (actionsWrap) {
      actionsWrap.hidden = topBar.dismissible === false;
    }
    if (todayBtn) {
      todayBtn.onclick = () => {
        hideForToday(hideKey);
        barEl.hidden = true;
      };
    }
    if (closeBtn) {
      closeBtn.onclick = () => {
        barEl.hidden = true;
      };
    }
  }

  let heroTimer = null;

  function applyHero(hero) {
    if (!hero) return;
    const coverEl = document.getElementById("hero-cover");
    const eyebrowEl = document.getElementById("hero-eyebrow");
    const titleEl = document.getElementById("hero-title");
    const ctaBtn = document.getElementById("hero-cta-btn");
    const deviceImg = document.getElementById("hero-device-img");
    const personImg = document.getElementById("hero-person-img");
    const captionEl = document.getElementById("hero-caption");
    const controlsEl = document.getElementById("hero-slider-controls");
    const dotsEl = document.getElementById("hero-dots");
    const prevBtn = document.getElementById("hero-prev");
    const nextBtn = document.getElementById("hero-next");

    const rawSlides = Array.isArray(hero.slides) ? hero.slides : [];
    const activeSlides = rawSlides.filter(s => s && s.enabled !== false);
    const slides = activeSlides.length > 0 ? activeSlides : rawSlides.slice(0, 1);

    let currentIdx = 0;

    function renderSlide(index, animate) {
      const slide = slides[index];
      if (!slide || !coverEl) return;
      currentIdx = index;

      const updateDom = () => {
        if (slide.bgGradient) coverEl.style.background = slide.bgGradient;
        if (eyebrowEl) eyebrowEl.textContent = slide.eyebrow || "";
        if (titleEl) titleEl.innerHTML = slide.title || "";
        if (ctaBtn) {
          ctaBtn.textContent = slide.ctaText || "설치 상담";
          ctaBtn.removeAttribute("data-open");
          ctaBtn.onclick = e => {
            e.preventDefault();
            triggerAction(slide.ctaAction || "modal:consult", ctaBtn);
          };
        }
        if (deviceImg && slide.deviceImg) {
          deviceImg.src = slide.deviceImg;
          deviceImg.hidden = false;
        } else if (deviceImg && slide.deviceImg === "") {
          deviceImg.hidden = true;
        }
        if (personImg && slide.personImg) {
          personImg.src = slide.personImg;
          personImg.hidden = false;
        } else if (personImg && slide.personImg === "") {
          personImg.hidden = true;
        }
        if (captionEl) {
          captionEl.textContent = slide.caption || "";
          captionEl.hidden = !slide.caption;
        }
        if (dotsEl) {
          [...dotsEl.children].forEach((dot, dIdx) => {
            dot.setAttribute("aria-selected", String(dIdx === index));
          });
        }
      };

      if (animate) {
        coverEl.classList.add("is-switching");
        setTimeout(() => {
          updateDom();
          coverEl.classList.remove("is-switching");
        }, 140);
      } else {
        updateDom();
      }
    }

    if (heroTimer) {
      clearInterval(heroTimer);
      heroTimer = null;
    }

    if (controlsEl && dotsEl) {
      if (slides.length <= 1) {
        controlsEl.hidden = true;
      } else {
        controlsEl.hidden = false;
        dotsEl.replaceChildren();
        slides.forEach((s, idx) => {
          const dot = document.createElement("button");
          dot.type = "button";
          dot.className = "hero-dot";
          dot.setAttribute("role", "tab");
          dot.setAttribute("aria-label", `${idx + 1}번 배너 보기`);
          dot.setAttribute("aria-selected", String(idx === 0));
          dot.addEventListener("click", () => {
            renderSlide(idx, true);
            restartAutoplay();
          });
          dotsEl.appendChild(dot);
        });

        if (prevBtn) {
          prevBtn.onclick = () => {
            const next = (currentIdx - 1 + slides.length) % slides.length;
            renderSlide(next, true);
            restartAutoplay();
          };
        }
        if (nextBtn) {
          nextBtn.onclick = () => {
            const next = (currentIdx + 1) % slides.length;
            renderSlide(next, true);
            restartAutoplay();
          };
        }
      }
    }

    function restartAutoplay() {
      if (heroTimer) clearInterval(heroTimer);
      if (hero.autoplay !== false && slides.length > 1) {
        const sec = Math.max(3, Number(hero.intervalSec) || 6);
        heroTimer = setInterval(() => {
          const next = (currentIdx + 1) % slides.length;
          renderSlide(next, true);
        }, sec * 1000);
      }
    }

    if (coverEl && slides.length > 1) {
      coverEl.onmouseenter = () => {
        if (heroTimer) clearInterval(heroTimer);
      };
      coverEl.onmouseleave = () => {
        restartAutoplay();
      };
    }

    renderSlide(0, false);
    restartAutoplay();

    // Apply right-side 2 cards
    if (Array.isArray(hero.sideCards)) {
      hero.sideCards.slice(0, 2).forEach((card, idx) => {
        const el = document.getElementById("hero-side-" + (idx + 1));
        if (!el || !card) return;
        if (card.bgColor) el.style.background = card.bgColor;
        if (card.textColor) el.style.color = card.textColor;
        const label = el.querySelector(".scene-label");
        const strong = el.querySelector("strong");
        const img = el.querySelector("img");
        const linkSpan = el.querySelector(".side-link");
        if (label) label.textContent = card.label || "";
        if (strong) strong.innerHTML = card.title || "";
        if (img && card.img) img.src = card.img;
        if (linkSpan) linkSpan.textContent = card.linkText || "";
        if (card.href && card.href.startsWith("modal:")) {
          el.href = "#";
          el.onclick = e => {
            e.preventDefault();
            triggerAction(card.href, el);
          };
        } else {
          el.href = card.href || "#";
          el.onclick = null;
        }
      });
    }

    // Apply bottom promo strip
    const stripEl = document.getElementById("hero-strip");
    if (stripEl && hero.strip) {
      stripEl.hidden = hero.strip.enabled === false;
      const mainSpan = document.getElementById("hero-strip-main");
      const priceSpan = document.getElementById("hero-strip-price");
      const subSmall = document.getElementById("hero-strip-sub");
      if (mainSpan) mainSpan.innerHTML = hero.strip.mainText || "";
      if (priceSpan) priceSpan.textContent = hero.strip.priceBadge || "";
      if (subSmall) subSmall.textContent = hero.strip.subText || "";
      if (hero.strip.href) {
        if (hero.strip.href.startsWith("modal:")) {
          stripEl.href = "#";
          stripEl.onclick = e => {
            e.preventDefault();
            triggerAction(hero.strip.href, stripEl);
          };
        } else {
          stripEl.href = hero.strip.href;
          stripEl.onclick = null;
        }
      }
    }
  }

  function applyPopups(popups) {
    const root = document.getElementById("popup-layer-root");
    if (!root || !Array.isArray(popups)) return;
    root.replaceChildren();

    function syncPopupBackdrop() {
      const hasCards = root.querySelectorAll(".layer-popup-card").length > 0;
      root.classList.toggle("has-backdrop", hasCards);
    }

    root.onclick = e => {
      if (e.target !== root) return;
      const cards = root.querySelectorAll(".layer-popup-card");
      if (cards.length) {
        cards[cards.length - 1].remove();
        syncPopupBackdrop();
      }
    };

    const kstNow = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);

    popups.forEach((popup, index) => {
      if (!popup || !popup.enabled) return;
      if (popup.startDate && kstNow < popup.startDate) return;
      if (popup.endDate && kstNow > popup.endDate) return;
      const hideKey = "livon_hide_popup_" + popup.id;
      if (isHiddenToday(hideKey)) return;

      const card = document.createElement("aside");
      const pos = popup.position || "center";
      card.className = `layer-popup-card pos-${pos}`;
      card.style.setProperty("--popup-w", (Number(popup.width) || 400) + "px");
      if (pos !== "center" && index > 0) {
        card.style.top = (86 + index * 28) + "px";
      }

      if (popup.imageUrl) {
        const media = document.createElement("div");
        media.className = "layer-popup-media";
        const img = document.createElement("img");
        img.src = popup.imageUrl;
        img.alt = popup.title || "프로모션 안내 이미지";
        media.appendChild(img);
        card.appendChild(media);
      }

      const body = document.createElement("div");
      body.className = "layer-popup-body";

      if (popup.badge) {
        const badge = document.createElement("span");
        badge.className = "layer-popup-badge";
        badge.textContent = popup.badge;
        body.appendChild(badge);
      }

      if (popup.title) {
        const h3 = document.createElement("h3");
        h3.className = "layer-popup-title";
        h3.textContent = popup.title;
        body.appendChild(h3);
      }

      if (popup.body) {
        const desc = document.createElement("p");
        desc.className = "layer-popup-desc";
        desc.textContent = popup.body;
        body.appendChild(desc);
      }

      if (popup.ctaText) {
        const cta = document.createElement("button");
        cta.type = "button";
        cta.className = "layer-popup-cta";
        cta.textContent = popup.ctaText;
        cta.addEventListener("click", () => {
          card.remove();
          syncPopupBackdrop();
          triggerAction(popup.ctaAction || "modal:consult", cta);
        });
        body.appendChild(cta);
      }

      card.appendChild(body);

      const foot = document.createElement("div");
      foot.className = "layer-popup-foot";

      if (popup.showOncePerDay !== false) {
        const todayBtn = document.createElement("button");
        todayBtn.type = "button";
        todayBtn.textContent = "오늘 하루 보지 않기";
        todayBtn.addEventListener("click", () => {
          hideForToday(hideKey);
          card.remove();
          syncPopupBackdrop();
        });
        foot.appendChild(todayBtn);
      } else {
        foot.appendChild(document.createElement("span"));
      }

      const closeBtn = document.createElement("button");
      closeBtn.type = "button";
      closeBtn.className = "layer-popup-close-strong";
      closeBtn.textContent = "닫기 ✕";
      closeBtn.addEventListener("click", () => {
        card.remove();
        syncPopupBackdrop();
      });
      foot.appendChild(closeBtn);

      card.appendChild(foot);
      root.appendChild(card);
    });
    syncPopupBackdrop();
  }

  function applyFooter(footer, phoneOverride) {
    if (!footer) return;
    const effectivePhone = phoneOverride || footer.phone || "1600-7835";
    const cleanTel = effectivePhone.replace(/[^\d+]/g, "");

    document.querySelectorAll("[data-foot]").forEach(el => {
      const key = el.getAttribute("data-foot");
      if (key === "phone") {
        el.textContent = effectivePhone;
      } else if (footer[key] !== undefined) {
        el.textContent = footer[key];
      }
    });

    document.querySelectorAll("[data-brand-name]").forEach(el => {
      if (footer.brandName) el.textContent = footer.brandName;
    });

    const footPhoneLink = document.getElementById("foot-phone-link");
    if (footPhoneLink) footPhoneLink.href = "tel:" + cleanTel;

    const consultTelLink = document.getElementById("consult-tel-link");
    if (consultTelLink) {
      consultTelLink.href = "tel:" + cleanTel;
      consultTelLink.textContent = "전화 상담 " + effectivePhone;
    }

    const emailLink = document.getElementById("foot-email-link");
    if (emailLink && footer.email) {
      emailLink.href = "mailto:" + footer.email;
    }

    const certList = document.getElementById("foot-cert-list");
    if (certList && Array.isArray(footer.certBadges)) {
      certList.replaceChildren();
      footer.certBadges.filter(Boolean).forEach(text => {
        const li = document.createElement("li");
        li.textContent = text;
        certList.appendChild(li);
      });
    }

    const snsList = document.getElementById("foot-sns-list");
    if (snsList && Array.isArray(footer.snsLinks)) {
      snsList.replaceChildren();
      footer.snsLinks.filter(item => item && item.enabled !== false && item.label).forEach(item => {
        const a = document.createElement("a");
        a.textContent = item.label;
        a.href = item.url || "#";
        if (/^https?:\/\//i.test(item.url || "")) {
          a.target = "_blank";
          a.rel = "noopener";
        }
        snsList.appendChild(a);
      });
    }

    const adminShortcut = document.getElementById("foot-admin-shortcut");
    if (adminShortcut) {
      adminShortcut.hidden = footer.showAdminShortcut === false;
    }

    const termsBody = document.getElementById("terms-dialog-body");
    if (termsBody && footer.termsText) termsBody.textContent = footer.termsText;

    const privacyBody = document.getElementById("privacy-dialog-body");
    if (privacyBody && footer.privacyText) privacyBody.textContent = footer.privacyText;
  }

  function applyLandingOverrides(landing) {
    if (!landing || !landing.overrides) return;
    const ov = landing.overrides;
    if (ov.pageTitle) document.title = ov.pageTitle;
    const headCta = document.getElementById("head-cta-btn");
    if (headCta && ov.headCtaText) headCta.textContent = ov.headCtaText;

    const consultEndTitle = document.getElementById("consult-end-title");
    if (consultEndTitle && ov.consultHeadline) {
      consultEndTitle.innerHTML = ov.consultHeadline.replace(/\n/g, "<br>");
    }
  }

  function detectClientEnv() {
    const ua = navigator.userAgent || "";
    let device = "Desktop";
    if (/ipad|tablet/i.test(ua)) device = "Tablet";
    else if (/mobi|iphone|android/i.test(ua)) device = "Mobile";

    let os = "기타";
    if (/windows/i.test(ua)) os = "Windows";
    else if (/iphone|ipad/i.test(ua)) os = "iOS";
    else if (/android/i.test(ua)) os = "Android";
    else if (/mac/i.test(ua)) os = "macOS";

    let browser = "기타";
    if (/kakaotalk/i.test(ua)) browser = "KakaoTalk";
    else if (/naver/i.test(ua)) browser = "Naver App";
    else if (/edg\//i.test(ua)) browser = "Edge";
    else if (/chrome\//i.test(ua)) browser = "Chrome";
    else if (/safari\//i.test(ua)) browser = "Safari";

    return { device, os, browser };
  }

  function classifyChannelLocal(ref, utmSource, utmMedium) {
    const s = (utmSource || "").toLowerCase();
    const m = (utmMedium || "").toLowerCase();
    const r = (ref || "").toLowerCase();
    if (s.includes("naver") || r.includes("naver.com")) return "naver";
    if (s.includes("google") || r.includes("google.")) return "google";
    if (s.includes("kakao") || s.includes("daum") || r.includes("kakao.com") || r.includes("daum.net")) return "kakao";
    if (s.includes("instagram") || s.includes("facebook") || s.includes("youtube") || m.includes("social") || r.includes("instagram.com") || r.includes("facebook.com") || r.includes("youtube.com")) return "social";
    if (!r && !s) return "direct";
    return "referral";
  }

  async function recordPageVisit(slug, landingName, serverIp) {
    const sessionId = getSessionId();
    const params = new URLSearchParams(location.search);
    const payload = {
      eventType: "pageview",
      sessionId,
      landingSlug: slug,
      path: location.pathname + location.search,
      host: location.host,
      referrer: document.referrer || "",
      utmSource: params.get("utm_source") || "",
      utmMedium: params.get("utm_medium") || "",
      utmCampaign: params.get("utm_campaign") || "",
      screen: `${window.screen.width}x${window.screen.height}`
    };

    let resolvedIp = serverIp || "127.0.0.1";
    try {
      const resp = await fetch("/api/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (resp.ok) {
        const data = await resp.json();
        if (data && data.ip) resolvedIp = data.ip;
      }
    } catch {
      // Static fallback
    }

    // Mirror visit locally as resilient backup
    const now = new Date();
    const kst = new Date(now.getTime() + 9 * 3600000);
    const env = detectClientEnv();
    let domain = "(직접 유입)";
    if (payload.referrer) {
      try {
        const u = new URL(payload.referrer);
        domain = u.hostname.replace(/^www\./, "");
        if (domain === location.hostname.replace(/^www\./, "")) domain = "(내부 이동)";
      } catch {
        domain = payload.referrer.slice(0, 50);
      }
    }

    const localVisits = readJsonLS(LS_VISITS_KEY, []);
    localVisits.unshift({
      id: "v-local-" + Date.now(),
      timestamp: now.toISOString(),
      date: kst.toISOString().slice(0, 10),
      hour: kst.getUTCHours(),
      ip: resolvedIp,
      sessionId,
      landingSlug: slug,
      landingName: landingName || (slug === "main" ? "메인 홈페이지" : slug),
      path: payload.path,
      referrer: payload.referrer,
      referrerDomain: domain,
      channel: domain === "(내부 이동)" ? "direct" : classifyChannelLocal(payload.referrer, payload.utmSource, payload.utmMedium),
      utmSource: payload.utmSource,
      utmMedium: payload.utmMedium,
      utmCampaign: payload.utmCampaign,
      device: env.device,
      os: env.os,
      browser: env.browser,
      screen: payload.screen,
      converted: false,
      telClicked: false,
      isSample: false
    });
    writeJsonLS(LS_VISITS_KEY, localVisits.slice(0, 1000));
  }

  // Track phone link clicks
  document.addEventListener("click", event => {
    const telLink = event.target.closest("[data-track-tel]");
    if (!telLink) return;
    const sessionId = getSessionId();
    fetch("/api/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventType: "tel_click", sessionId })
    }).catch(() => {});

    const localVisits = readJsonLS(LS_VISITS_KEY, []);
    const target = localVisits.find(v => v.sessionId === sessionId);
    if (target) {
      target.telClicked = true;
      writeJsonLS(LS_VISITS_KEY, localVisits);
    }
  });

  // Expose consultation submission handler for app.js
  let currentLandingName = "메인 홈페이지";
  window.livonSubmitConsult = async function ({ name, phone, region, memo }) {
    const slug = getLandingSlug();
    const sessionId = getSessionId();
    const params = new URLSearchParams(location.search);
    const body = {
      name,
      phone,
      region,
      memo,
      sessionId,
      landingSlug: slug,
      landingName: currentLandingName,
      referrer: document.referrer || "",
      utmSource: params.get("utm_source") || "",
      utmMedium: params.get("utm_medium") || ""
    };

    let apiResult = null;
    try {
      const resp = await fetch("/api/consults", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      if (resp.ok) {
        apiResult = await resp.json();
      }
    } catch {
      // Fallback below
    }

    const nowIso = new Date().toISOString();
    const env = detectClientEnv();
    const record = (apiResult && apiResult.consult) || {
      id: "CS-" + nowIso.slice(0, 10).replace(/-/g, "") + "-" + String(Math.floor(Math.random() * 900) + 100),
      name,
      phone,
      region,
      memo,
      status: "new",
      assignee: "미배정",
      adminNote: "",
      landingSlug: slug,
      landingName: currentLandingName,
      channel: classifyChannelLocal(body.referrer, body.utmSource, body.utmMedium),
      referrer: body.referrer,
      ip: "127.0.0.1",
      device: env.device,
      createdAt: nowIso,
      updatedAt: nowIso,
      history: [{ at: nowIso, status: "new", note: `온라인 상담 접수 (${currentLandingName})` }]
    };

    const cachedConsults = readJsonLS(LS_CONSULTS_KEY, []);
    if (!cachedConsults.some(c => c.id === record.id)) {
      cachedConsults.unshift(record);
      writeJsonLS(LS_CONSULTS_KEY, cachedConsults);
    }

    const localVisits = readJsonLS(LS_VISITS_KEY, []);
    const v = localVisits.find(item => item.sessionId === sessionId);
    if (v) {
      v.converted = true;
      writeJsonLS(LS_VISITS_KEY, localVisits);
    }

    return { ok: true, consult: record };
  };

  async function initCmsClient() {
    const slug = getLandingSlug();
    let siteConfig = readJsonLS(LS_CONFIG_KEY, null);
    const localLandings = readJsonLS(LS_LANDINGS_KEY, []);
    let activeLanding = slug !== "main" ? localLandings.find(l => l.slug === slug) || null : null;
    let clientIp = "";

    try {
      const resp = await fetch(`/api/bootstrap?lp=${encodeURIComponent(slug)}`, { cache: "no-store" });
      if (resp.ok) {
        const data = await resp.json();
        clientIp = data.clientIp || "";
        if (data.siteConfig) {
          // Prefer whichever config was updated more recently (protects against serverless cold start reset)
          const localTime = siteConfig && siteConfig.updatedAt ? Date.parse(siteConfig.updatedAt) : 0;
          const serverTime = data.siteConfig.updatedAt ? Date.parse(data.siteConfig.updatedAt) : 0;
          if (!siteConfig || serverTime >= localTime) {
            siteConfig = data.siteConfig;
            writeJsonLS(LS_CONFIG_KEY, siteConfig);
          }
        }
        if (slug !== "main" && data.landing) {
          const localLpTime = activeLanding && activeLanding.updatedAt ? Date.parse(activeLanding.updatedAt) : 0;
          const serverLpTime = data.landing.updatedAt ? Date.parse(data.landing.updatedAt) : 0;
          if (!activeLanding || serverLpTime >= localLpTime) {
            activeLanding = data.landing;
          }
        }
      }
    } catch {
      // Static fallback uses localStorage or built-in HTML defaults
    }

    if (siteConfig) {
      const isPreview = new URLSearchParams(location.search).get("preview") === "1";
      const useLanding = activeLanding && (activeLanding.status !== "draft" || isPreview);

      if (useLanding) {
        currentLandingName = activeLanding.name || slug;
        const ov = activeLanding.overrides || {};
        applyTopBar(ov.topBar || siteConfig.topBar, slug);
        applyHero(ov.hero || siteConfig.hero);
        applyFooter(siteConfig.footer, ov.phoneOverride);
        applyLandingOverrides(activeLanding);
        applyPopups(siteConfig.popups);
      } else {
        currentLandingName = "메인 홈페이지";
        applyTopBar(siteConfig.topBar, "main");
        applyHero(siteConfig.hero);
        applyFooter(siteConfig.footer);
        applyPopups(siteConfig.popups);
      }
    }

    recordPageVisit(slug, currentLandingName, clientIp);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initCmsClient);
  } else {
    initCmsClient();
  }
})();
