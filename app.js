firebase.initializeApp(APP_CONFIG.firebaseConfig);
const db = firebase.firestore();
const auth = firebase.auth();

let deviceId = localStorage.getItem("booking_device_id");
if (!deviceId) {
  deviceId = "dev_" + Math.random().toString(36).slice(2, 11);
  localStorage.setItem("booking_device_id", deviceId);
}

let currentResource = APP_CONFIG.resources[0].id;
let weekOffset = 0;
let isAdmin = false;
let selectedSlot = null;
let undoTimer = null;
let lastBookingId = null;
let bookings = [];
let blockedSlots = {};

const dayNames = ["週一", "週二", "週三", "週四", "週五"];

function getMonday(offset) {
  const now = new Date();
  const day = now.getDay() || 7;
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - day + 1 + offset * 7);
}

function formatDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function init() {
  document.getElementById("appTitle").textContent = APP_CONFIG.title;
  document.getElementById("appSubtitle").textContent = APP_CONFIG.subtitle;
  renderTabs();
  renderSchedule();
  bindEvents();

  // 即時監聽雲端預約資料
  db.collection("bookings").onSnapshot((snap) => {
    bookings = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    renderSchedule();
  }, (err) => {
    console.error(err);
    alert("讀取雲端預約失敗，請檢查 config.js 或網路連線：" + err.message);
  });

  // 即時監聽不開放時段設定
  db.collection("settings").doc("blocked").onSnapshot((doc) => {
    blockedSlots = doc.exists ? doc.data() : {};
    renderSchedule();
  });

  // 監聽管理員登入狀態
  auth.onAuthStateChanged((user) => {
    const email = user ? user.email.toLowerCase() : "";
    isAdmin = !!(user && APP_CONFIG.adminEmails.includes(email));
    updateAdminUI();
    renderSchedule();
  });
}

function renderTabs() {
  const wrap = document.getElementById("resourceTabs");
  wrap.innerHTML = APP_CONFIG.resources.map((r) => `
    <button class="tab-btn ${r.id === currentResource ? "active" : ""}" data-id="${r.id}">${r.name}</button>
  `).join("");
  wrap.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.onclick = () => {
      currentResource = btn.dataset.id;
      renderTabs();
      renderSchedule();
    };
  });
}

function renderSchedule() {
  const mon = getMonday(weekOffset);
  const dates = Array.from({ length: 5 }, (_, i) => {
    const d = new Date(mon);
    d.setDate(mon.getDate() + i);
    return d;
  });

  document.getElementById("weekRangeText").textContent = `${formatDate(dates[0])} ~ ${formatDate(dates[4])}`;
  document.getElementById("tableHeaderRow").innerHTML = `<th class="period-col">節次</th>` +
    dates.map((d, idx) => `<th>${dayNames[idx]}<br><small>${d.getMonth() + 1}/${d.getDate()}</small></th>`).join("");

  const tbody = document.getElementById("tableBody");
  const resBlocked = blockedSlots[currentResource] || [];

  tbody.innerHTML = APP_CONFIG.periods.map((p) => {
    const cells = dates.map((d, dayIdx) => {
      const dateStr = formatDate(d);
      const blockKey = `${dayIdx + 1}_${p.id}`;
      if (resBlocked.includes(blockKey)) return `<td class="slot-blocked">不開放</td>`;

      const found = bookings.find((b) =>
        b.resourceId === currentResource && b.date === dateStr && b.periodId === p.id
      );
      if (found) {
        const isMine = found.deviceId === deviceId;
        const canCancel = isAdmin || isMine;
        return `<td class="slot-booked ${isMine ? "slot-mine" : ""}" onclick="handleBookedClick('${found.id}', ${canCancel})">
          <div>${found.name}</div>
          ${found.note ? `<small>${found.note}</small>` : ""}
          ${canCancel ? `<div><small>[點此取消]</small></div>` : ""}
        </td>`;
      }
      return `<td class="slot-free" onclick="openBooking('${dateStr}', '${p.id}', '${p.name}')">+ 可預約</td>`;
    }).join("");
    return `<tr><td class="period-col">${p.name}</td>${cells}</tr>`;
  }).join("");
}

window.openBooking = function(dateStr, periodId, periodName) {
  const resName = APP_CONFIG.resources.find((r) => r.id === currentResource).name;
  selectedSlot = { resourceId: currentResource, date: dateStr, periodId };
  document.getElementById("bookingSlotInfo").textContent = `設備：${resName} ｜ 日期：${dateStr} ｜ 時段：${periodName}`;
  document.getElementById("inputName").value = localStorage.getItem("last_teacher_name") || "";
  document.getElementById("inputNote").value = "";
  document.getElementById("bookingModal").classList.remove("hidden");
};

window.handleBookedClick = async function(bookingId, canCancel) {
  const item = bookings.find((b) => b.id === bookingId);
  if (!item) return;
  if (!canCancel) {
    alert(`此時段已由「${item.name}」預約。\n（僅原預約裝置或管理員可取消）`);
    return;
  }
  if (confirm(`確定要取消「${item.name}」在 ${item.date} 的預約嗎？`)) {
    await db.collection("bookings").doc(bookingId).delete();
  }
};

window.closeModal = function(id) {
  document.getElementById(id).classList.add("hidden");
};

function showUndoToast(bookingId) {
  lastBookingId = bookingId;
  let sec = 5;
  const toast = document.getElementById("undoToast");
  const secSpan = document.getElementById("undoSec");
  secSpan.textContent = sec;
  toast.classList.remove("hidden");
  clearInterval(undoTimer);
  undoTimer = setInterval(() => {
    sec--;
    secSpan.textContent = sec;
    if (sec <= 0) {
      clearInterval(undoTimer);
      toast.classList.add("hidden");
    }
  }, 1000);
}

function bindEvents() {
  document.getElementById("btnPrevWeek").onclick = () => { weekOffset--; renderSchedule(); };
  document.getElementById("btnNextWeek").onclick = () => { weekOffset++; renderSchedule(); };
  document.getElementById("btnToday").onclick = () => { weekOffset = 0; renderSchedule(); };

  document.getElementById("bookingForm").onsubmit = async (e) => {
    e.preventDefault();
    const name = document.getElementById("inputName").value.trim();
    const note = document.getElementById("inputNote").value.trim();
    const conflict = bookings.some((b) =>
      b.resourceId === selectedSlot.resourceId &&
      b.date === selectedSlot.date &&
      b.periodId === selectedSlot.periodId
    );
    if (conflict) {
      alert("抱歉，此時段剛剛已被其他人預約了！");
      closeModal("bookingModal");
      return;
    }
    const docRef = await db.collection("bookings").add({
      ...selectedSlot,
      name,
      note,
      deviceId,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    localStorage.setItem("last_teacher_name", name);
    closeModal("bookingModal");
    showUndoToast(docRef.id);
  };

  document.getElementById("btnUndo").onclick = async () => {
    if (!lastBookingId) return;
    await db.collection("bookings").doc(lastBookingId).delete();
    clearInterval(undoTimer);
    document.getElementById("undoToast").classList.add("hidden");
  };

  document.getElementById("btnAdmin").onclick = async () => {
    if (isAdmin) {
      await auth.signOut();
    } else {
      document.getElementById("loginModal").classList.remove("hidden");
    }
  };

  document.getElementById("loginForm").onsubmit = async (e) => {
    e.preventDefault();
    const email = document.getElementById("loginEmail").value.trim();
    const pwd = document.getElementById("loginPassword").value;
    try {
      await auth.signInWithEmailAndPassword(email, pwd);
      closeModal("loginModal");
    } catch (err) {
      alert("登入失敗：" + err.message);
    }
  };

  document.getElementById("btnBlocked").onclick = () => {
    const res = APP_CONFIG.resources.find((r) => r.id === currentResource);
    document.getElementById("blockedResourceName").textContent = res.name;
    const saved = blockedSlots[currentResource] || [];
    let html = `<table><tr><th>節次</th>${dayNames.map((d) => `<th>${d}</th>`).join("")}</tr>`;
    APP_CONFIG.periods.forEach((p) => {
      html += `<tr><td>${p.name}</td>`;
      for (let d = 1; d <= 5; d++) {
        const key = `${d}_${p.id}`;
        html += `<td><input type="checkbox" value="${key}" ${saved.includes(key) ? "checked" : ""}></td>`;
      }
      html += `</tr>`;
    });
    html += `</table>`;
    document.getElementById("blockedGrid").innerHTML = html;
    document.getElementById("blockedModal").classList.remove("hidden");
  };

  document.getElementById("btnSaveBlocked").onclick = async () => {
    const checked = Array.from(document.querySelectorAll("#blockedGrid input:checked")).map((el) => el.value);
    await db.collection("settings").doc("blocked").set({ [currentResource]: checked }, { merge: true });
    closeModal("blockedModal");
  };

  document.getElementById("btnExport").onclick = () => {
    const header = ["日期", "設備", "節次", "預約教師", "班級或用途"];
    const rows = bookings.map((b) => {
      const rName = APP_CONFIG.resources.find((r) => r.id === b.resourceId)?.name || b.resourceId;
      const pName = APP_CONFIG.periods.find((p) => p.id === b.periodId)?.name || b.periodId;
      return [b.date, rName, pName, b.name, b.note || ""];
    });
    const csv = "\uFEFF" + [header, ...rows].map((r) => r.map((v) => `"${v}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `平板車預約紀錄_${formatDate(new Date())}.csv`;
    a.click();
  };
}

function updateAdminUI() {
  document.getElementById("adminBadge").classList.toggle("hidden", !isAdmin);
  document.getElementById("btnBlocked").classList.toggle("hidden", !isAdmin);
  document.getElementById("btnAdmin").textContent = isAdmin ? "🚪 登出管理員" : "🔐 管理員登入";
}

init();
