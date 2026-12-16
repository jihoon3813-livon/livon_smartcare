const scenes = {
  motion: {
    clock: "10:30",
    device: "거실 · 활동량 감지기",
    title: "조용한 거실의 아침",
    copy: "오늘 아침에는 한동안 거실에서 움직임이 감지되지 않았어요.",
    message: "거실의 활동이 한동안 감지되지 않았어요.",
    next: "부모님께 전화를 걸어 주무시거나 외출하셨는지 안부를 물어보세요."
  },
  door: {
    clock: "14:15",
    device: "현관 · 출입문 감지기",
    title: "오후 두 시, 열린 현관문",
    copy: "오후 2시 15분, 현관문이 열렸다는 신호가 기록됐어요.",
    message: "부모님 댁 현관문이 열렸어요.",
    next: "예정된 외출이나 방문이 있었는지 궁금하다면 부모님께 연락해 보세요."
  },
  help: {
    clock: "19:42",
    device: "침실 · 응급호출기",
    title: "침실에서 누른 호출 버튼",
    copy: "저녁 7시 42분, 침실에서 응급호출기 버튼을 눌렀어요.",
    message: "부모님 댁에서 도움을 요청했어요.",
    next: "부모님께 바로 연락해 어떤 도움이 필요한지 확인하세요."
  }
};
const sceneButtons = [...document.querySelectorAll("[data-scene]")];
const detail = document.getElementById("detail-trigger");
const nextStep = document.getElementById("next-step");
const fields = {
  "[data-clock]": "clock",
  "[data-device]": "device",
  "[data-place-title]": "title",
  "[data-place-copy]": "copy",
  "[data-message]": "message",
  "[data-next]": "next"
};
function setDetail(expanded) {
  if (!detail || !nextStep) return;
  detail.setAttribute("aria-expanded", String(expanded));
  detail.textContent = expanded ? "가족이 할 수 있는 일 접기" : "가족이 할 수 있는 일 보기";
  nextStep.hidden = !expanded;
}
function selectScene(key) {
  const scene = scenes[key];
  if (!scene) return;
  sceneButtons.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.scene === key)));
  const sceneImage = document.getElementById("scene-img");
  if (sceneImage) {
    sceneImage.src = "assets/story/" + key + ".webp";
    sceneImage.alt = scene.device.split(" · ").pop() + " 실물 사진";
  }
  for (const [selector, property] of Object.entries(fields)) {
    const field = document.querySelector(selector);
    if (field) field.textContent = scene[property];
  }
  setDetail(false);
}
sceneButtons.forEach(button => button.addEventListener("click", () => selectScene(button.dataset.scene)));
if (detail) detail.addEventListener("click", () => setDetail(nextStep.hidden));
document.querySelectorAll("[data-show-scene]").forEach(link => {
  link.addEventListener("click", () => selectScene(link.dataset.showScene));
});
selectScene("motion");
let activeDialog = null;
let originalTrigger = null;
function openDialog(id, trigger) {
  const dialog = document.getElementById(id);
  if (!dialog || dialog.open) return;
  if (activeDialog && activeDialog.open) {
    activeDialog.close();
  } else {
    originalTrigger = trigger;
  }
  activeDialog = dialog;
  dialog.showModal();
  dialog.scrollTop = 0;
  const closeButton = dialog.querySelector("[data-close]");
  if (closeButton) closeButton.focus({preventScroll: true});
}
document.querySelectorAll("[data-open]").forEach(trigger => {
  trigger.addEventListener("click", () => openDialog(trigger.dataset.open, trigger));
});
document.querySelectorAll("dialog").forEach(dialog => {
  dialog.querySelectorAll("[data-close]").forEach(button => {
    button.addEventListener("click", () => dialog.close());
  });
  dialog.addEventListener("close", () => {
    if (activeDialog !== dialog || dialog.open) return;
    activeDialog = null;
    if (originalTrigger) originalTrigger.focus({preventScroll: true});
    originalTrigger = null;
  });
});
const consultForm = document.getElementById("consult-form");
const phoneInput = document.getElementById("consult-phone");
const completeDetails = document.getElementById("complete-details");

function formatPhone(value) {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.startsWith("02")) {
    if (digits.length <= 5) return digits.slice(0, 2) + "-" + digits.slice(2);
    if (digits.length <= 9) return digits.slice(0, 2) + "-" + digits.slice(2, 5) + "-" + digits.slice(5);
    return digits.slice(0, 2) + "-" + digits.slice(2, 6) + "-" + digits.slice(6, 10);
  }
  if (digits.length <= 7) return digits.slice(0, 3) + "-" + digits.slice(3);
  if (digits.length <= 10) return digits.slice(0, 3) + "-" + digits.slice(3, 6) + "-" + digits.slice(6);
  return digits.slice(0, 3) + "-" + digits.slice(3, 7) + "-" + digits.slice(7);
}

function setFieldError(input, errorEl, message) {
  if (!errorEl) return;
  if (message) {
    errorEl.textContent = message;
    errorEl.hidden = false;
    if (input) input.setAttribute("aria-invalid", "true");
  } else {
    errorEl.textContent = "";
    errorEl.hidden = true;
    if (input) input.removeAttribute("aria-invalid");
  }
}

if (phoneInput) {
  phoneInput.addEventListener("input", () => {
    phoneInput.value = formatPhone(phoneInput.value);
    setFieldError(phoneInput, document.getElementById("err-phone"), "");
  });
}

if (consultForm) {
  const nameInput = document.getElementById("consult-name");
  const regionInput = document.getElementById("consult-region");
  const memoInput = document.getElementById("consult-memo");
  const agreeInput = document.getElementById("consult-agree");

  [
    [nameInput, "err-name"],
    [regionInput, "err-region"],
    [agreeInput, "err-agree"]
  ].forEach(([el, errId]) => {
    if (!el) return;
    el.addEventListener(el.type === "checkbox" ? "change" : "input", () => {
      setFieldError(el, document.getElementById(errId), "");
    });
  });

  consultForm.addEventListener("submit", event => {
    event.preventDefault();
    const name = nameInput ? nameInput.value.trim() : "";
    const phone = phoneInput ? phoneInput.value.trim() : "";
    const region = regionInput ? regionInput.value.trim() : "";
    const memo = memoInput ? memoInput.value.trim() : "";
    const agreed = agreeInput ? agreeInput.checked : false;

    let firstInvalid = null;

    if (name.length < 2) {
      setFieldError(nameInput, document.getElementById("err-name"), "신청자 이름을 2자 이상 입력해 주세요.");
      firstInvalid = firstInvalid || nameInput;
    } else {
      setFieldError(nameInput, document.getElementById("err-name"), "");
    }

    const phoneDigits = phone.replace(/\D/g, "");
    if (phoneDigits.length < 9 || phoneDigits.length > 11) {
      setFieldError(phoneInput, document.getElementById("err-phone"), "올바른 연락처(9~11자리)를 입력해 주세요.");
      firstInvalid = firstInvalid || phoneInput;
    } else {
      setFieldError(phoneInput, document.getElementById("err-phone"), "");
    }

    if (region.length < 2) {
      setFieldError(regionInput, document.getElementById("err-region"), "설치 희망 지역(시/구 등)을 입력해 주세요.");
      firstInvalid = firstInvalid || regionInput;
    } else {
      setFieldError(regionInput, document.getElementById("err-region"), "");
    }

    if (!agreed) {
      setFieldError(agreeInput, document.getElementById("err-agree"), "개인정보 수집 및 상담 안내에 동의해 주세요.");
      firstInvalid = firstInvalid || agreeInput;
    } else {
      setFieldError(agreeInput, document.getElementById("err-agree"), "");
    }

    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }

    const nowStr = new Date().toLocaleString("ko-KR");
    const submitBtn = consultForm.querySelector('[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    const finishSubmit = (consultId) => {
      if (submitBtn) submitBtn.disabled = false;
      if (completeDetails) {
        completeDetails.replaceChildren();
        const rows = [];
        if (consultId) rows.push(["접수 번호", consultId]);
        rows.push(
          ["신청자 이름", name],
          ["연락처", phone],
          ["설치 희망 지역", region]
        );
        if (memo) rows.push(["문의사항", memo]);
        rows.push(["접수 일시", nowStr]);
        for (const [label, val] of rows) {
          const wrap = document.createElement("div");
          const dt = document.createElement("dt");
          const dd = document.createElement("dd");
          dt.textContent = label;
          dd.textContent = val;
          wrap.append(dt, dd);
          completeDetails.append(wrap);
        }
      }
      consultForm.reset();
      openDialog("complete", submitBtn);
    };

    if (typeof window.livonSubmitConsult === "function") {
      window.livonSubmitConsult({ name, phone, region, memo })
        .then(res => finishSubmit(res && res.consult ? res.consult.id : ""))
        .catch(() => finishSubmit(""));
    } else {
      finishSubmit("");
    }
  });
}

// Case study tabs (119 rescue cases vs family alert reviews)
const caseTabs = [...document.querySelectorAll("[data-case-tab]")];
const casePanels = [...document.querySelectorAll("[data-case-panel]")];
function selectCaseTab(key) {
  caseTabs.forEach(tab => {
    const active = tab.dataset.caseTab === key;
    tab.setAttribute("aria-selected", String(active));
  });
  casePanels.forEach(panel => {
    panel.hidden = panel.dataset.casePanel !== key;
  });
}
caseTabs.forEach(tab => {
  tab.addEventListener("click", () => selectCaseTab(tab.dataset.caseTab));
});

// Press case video toggle (lazy-load KakaoTV embed on click)
const videoToggleBtn = document.getElementById("case-video-toggle");
const pressImageWrap = document.getElementById("case-press-image-wrap");
const pressVideoWrap = document.getElementById("case-press-video-wrap");
const pressIframe = document.getElementById("case-press-iframe");
if (videoToggleBtn && pressImageWrap && pressVideoWrap && pressIframe) {
  videoToggleBtn.addEventListener("click", () => {
    const isOpen = videoToggleBtn.getAttribute("aria-expanded") === "true";
    if (isOpen) {
      videoToggleBtn.setAttribute("aria-expanded", "false");
      videoToggleBtn.textContent = "보도 영상 보기 ▶";
      pressVideoWrap.hidden = true;
      pressImageWrap.hidden = false;
      pressIframe.removeAttribute("src");
    } else {
      const src = videoToggleBtn.dataset.videoSrc || "";
      if (src && !pressIframe.getAttribute("src")) {
        pressIframe.setAttribute("src", src);
      }
      videoToggleBtn.setAttribute("aria-expanded", "true");
      videoToggleBtn.textContent = "이미지로 돌아가기";
      pressImageWrap.hidden = true;
      pressVideoWrap.hidden = false;
    }
  });
}
