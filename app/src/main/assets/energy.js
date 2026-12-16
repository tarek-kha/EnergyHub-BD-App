"use strict";

// Sample readings are local. No weather, meter or appliance services are connected.
const sites = [
  { icon: "university", name: ["Dhaka University", "ঢাকা বিশ্ববিদ্যালয়"], kwh: 8500, demand: 6.5, solar: 1.2, grid: 5.3,
    saved: 15000, percent: 15, temp: 25, panels: [500, 400, 500, 300], expected: 2, excess: 3.1 },
  { icon: "office", name: ["Office 04", "অফিস ০৪"], kwh: 4250, demand: 3.8, solar: .8, grid: 3,
    saved: 7500, percent: 14, temp: 26, panels: [310, 210, 380, 190], expected: 1.4, excess: 1.2 },
  { icon: "factory", name: ["Factory 02", "কারখানা ০২"], kwh: 21400, demand: 18.4, solar: 4.1, grid: 14.3,
    saved: 29000, percent: 12, temp: 27, panels: [1800, 1200, 1600, 1250], expected: 6.8, excess: 4.6 }
];
const categories = [
  ["AC schedules & maintenance", "এসির সময়সূচি ও রক্ষণাবেক্ষণ", 600],
  ["After-hours lights & fans", "অফিসের পর লাইট ও ফ্যান", 400],
  ["Idle lab and office equipment", "অব্যবহৃত ল্যাব ও অফিস সরঞ্জাম", 250],
  ["Other verified corrections", "অন্যান্য যাচাইকৃত সংশোধন", 250]
];
const rooms = [
  { icon: "bed", name: ["Bedroom", "শোবার ঘর"], devices: [
    ["Air Conditioner", "এসি", 72], ["Ceiling Fan", "সিলিং ফ্যান", 10],
    ["Reading Lamp", "পড়ার বাতি", 4], ["Charger", "চার্জার", 2]
  ]},
  { icon: "sofa", name: ["Living Room", "বসার ঘর"], devices: [
    ["Smart TV", "স্মার্ট টিভি", 10], ["Air Conditioner", "এসি", 20],
    ["Air Freshener", "এয়ার ফ্রেশনার", 2], ["Lamp", "বাতি", 4]
  ]},
  { icon: "chair", name: ["Study Room", "পড়ার ঘর"], devices: [
    ["Computer", "কম্পিউটার", 37], ["Desk Lamp", "টেবিল ল্যাম্প", 4],
    ["Ceiling Fan", "সিলিং ফ্যান", 16], ["Router", "রাউটার", 3]
  ]}
];
const metrics = [["Capacity", "ধারণক্ষমতা"], ["Consumed", "ব্যবহার"], ["Used in battery", "ব্যাটারিতে"]];
const periodFactor = { day: 1/7, week: 1, month: 30/7, year: 365/7 };
const periods = {
  day: ["Today","আজ"], week: ["This Week","এই সপ্তাহ"],
  month: ["This Month","এই মাস"], year: ["This Year","এই বছর"]
};
const $ = id => document.getElementById(id);
const all = selector => Array.from(document.querySelectorAll(selector));
const t = (en, bn) => prefs.language === "bn" ? bn : en;
const fmt = value => value.toLocaleString(t("en-US","bn-BD"), {maximumFractionDigits: 1});
const energy = value => value + " kWh";
const sum = values => values.reduce((a, b) => a + b, 0);
const icon = name => `<svg aria-hidden="true"><use href="#${name}"/></svg>`;
const panelId = n => "PN#" + String(n + 1).padStart(2, "0");
const read = key => { try { return localStorage.getItem(key); } catch (_) { return null; } };
function save(key, value) {
  try { localStorage.setItem(key, value); return true; } catch (_) { return false; }
}

const storedTheme = read("eh-theme");
const prefs = {
  theme: ["system", "light", "dark"].includes(storedTheme) ? storedTheme : "dark",
  language: read("eh-language") === "bn" ? "bn" : "en",
  unit: read("eh-unit") === "F" ? "F" : "C",
  rememberSite: read("eh-rememberSite") === "true",
  reduceMotion: read("eh-reduceMotion") === "true"
};
const systemTheme = window.matchMedia("(prefers-color-scheme: dark)");
const storedSite = Number(read("eh-site"));
let siteIndex = prefs.rememberSite && sites[storedSite] ? storedSite : 0;
let panelIndex = 0, roomIndex = 1, deviceIndex = 0, metricIndex = 0;
let expanded = false, flowDays = 1, tab = "overview", dashboardScroll = 0;
let toastTimer, readingTimer, sheetReturnFocus;
const site = () => sites[siteIndex];
const siteLabel = () => t(...site().name);
const period = () => $("range").value;
const periodName = () => t(...periods[period()]);
const produced = n => Math.round(site().panels[n] * periodFactor[period()]);
const dataLabels = all("[data-bn]");
dataLabels.forEach(el => { el.dataset.en = el.textContent; });
const accessibleLabels = all("[data-label-bn]");
accessibleLabels.forEach(el => { el.dataset.labelEn = el.getAttribute("aria-label"); });

function renderHeader() {
  const date = new Date().toLocaleDateString(t("en-US","bn-BD"), {month:"short", day:"numeric"});
  const temp = site().temp;
  $("temperature").textContent = prefs.unit === "F" ? fmt(Math.round(temp * 1.8 + 32)) + "°F" : fmt(temp) + "°";
  $("weatherDate").textContent = t("Sunny / Today, ", "রৌদ্রোজ্জ্বল / আজ, ") + date + t(" · Demo"," · ডেমো");
  $("siteName").textContent = siteLabel();
  all(".site-title").forEach(el => { el.textContent = siteLabel(); });
}
function translate() {
  document.documentElement.lang = prefs.language;
  dataLabels.forEach(el => { el.textContent = el.dataset[prefs.language]; });
  accessibleLabels.forEach(el => el.setAttribute("aria-label", t(el.dataset.labelEn, el.dataset.labelBn)));
  if (!$("settingsPanel").hidden) $("sheetTitle").textContent = $("settingsButton").getAttribute("aria-label");
  renderAll();
}

function applyTheme() {
  const light = prefs.theme === "system" ? !systemTheme.matches : prefs.theme === "light";
  document.documentElement.dataset.theme = light ? "light" : "dark";
  document.querySelector('meta[name="theme-color"]').content = light ? "#f5f7fb" : "#262930";
  if (window.EnergyHubAppearance) window.EnergyHubAppearance.setLightBars(light);
}
if (systemTheme.addEventListener) systemTheme.addEventListener("change", applyTheme);
else systemTheme.addListener(applyTheme);

function syncSettings() {
  all("[data-pref]").forEach(group => {
    const selected = prefs[group.dataset.pref];
    group.querySelectorAll("button").forEach(el => el.setAttribute("aria-pressed", String(el.value === selected)));
  });
  $("rememberSite").checked = prefs.rememberSite;
  $("reduceMotion").checked = prefs.reduceMotion;
  motion.reduce(prefs.reduceMotion);
}
$("settingsPanel").onclick = e => {
  const button = e.target.closest("[data-pref] button");
  if (!button) return;
  const key = button.parentElement.dataset.pref;
  if (prefs[key] === button.value) return;
  const previous = button.parentElement.querySelector('[aria-pressed="true"]');
  motion.glide(button.parentElement, previous, button);
  prefs[key] = button.value;
  save("eh-" + key, button.value);
  syncSettings();
  if (key === "theme") applyTheme();
  if (key === "language") translate();
  if (key === "unit") renderHeader();
};
$("settingsPanel").onchange = e => {
  const {id, checked} = e.target;
  if (id !== "rememberSite" && id !== "reduceMotion") return;
  prefs[id] = checked;
  save("eh-" + id, String(checked));
  if (id === "rememberSite") save("eh-site", checked ? String(siteIndex) : "0");
  syncSettings();
};

function selectSite(n) {
  if (siteIndex === n) return;
  siteIndex = n;
  if (prefs.rememberSite) save("eh-site", String(n));
  panelIndex = 0;
  roomIndex = 1;
  expanded = false;
  $("panels").scrollLeft = 0;
  all("#steps input").forEach(box => { box.checked = false; });
  renderAll();
  motion.reveal($("sitePicker"));
  motion.reveal($("tab-" + tab));
}

function renderSavings() {
  const s = site();
  $("kwhVal").textContent = fmt(s.kwh);
  $("savingsBadge").textContent = t(
    `${s.percent}% below baseline • ৳${fmt(s.saved)} saved`,
    `বেসলাইনের চেয়ে ${fmt(s.percent)}% কম • ৳${fmt(s.saved)} সাশ্রয়`
  );
  $("demandVal").textContent = s.demand + " kW";
  $("solarVal").textContent = s.solar + " kW";
  $("gridVal").textContent = s.grid + " kW";
  const target = Math.round(s.kwh / (1 - s.percent/100) * .15);
  let remainder = target;
  $("savingRows").innerHTML = categories.map(([en,bn,weight],i) => {
    const value = i === categories.length-1 ? remainder : Math.round(target * weight / 1500);
    remainder -= value;
    return `<div class="saving-row"><div class="row"><span>${t(en,bn)}</span><strong>${fmt(value)} kWh</strong></div>
      <div class="track"><i style="width:${100 * weight / 1500}%"></i></div></div>`;
  }).join("");
}

// Allocate the panel's consumption across every room. Rounding the running
// total keeps the three rooms and the individual device readings consistent.
function panelData() {
  const capacity = produced(panelIndex);
  const consumed = Math.round(capacity * [.368, .44, .32, .51][panelIndex]);
  const battery = Math.round(capacity * [.056, .08, .12, .07][panelIndex]);
  const weight = sum(rooms.map(room => sum(room.devices.map(device => device[2]))));
  let cumulative = 0;
  const devices = rooms.map(room => room.devices.map(device => {
    const previous = Math.round(consumed * cumulative / weight);
    cumulative += device[2];
    return Math.round(consumed * cumulative / weight) - previous;
  }));
  return {values:[capacity, consumed, battery], devices};
}

function renderOverview() {
  $("periodName").textContent = periodName();
  $("range").setAttribute("aria-label", t("Production period, ", "উৎপাদনের সময়সীমা, ") + periodName());
  $("produced").textContent = energy(sum(site().panels.map((_,i) => produced(i))));
  const count = site().panels.length.toLocaleString(t("en-US","bn-BD"), {minimumIntegerDigits: 2});
  $("panelCount").textContent = count + t(" Panels","টি প্যানেল");
  $("metrics").innerHTML = panelData().values.map((value,i) =>
    `<button class="metric" aria-pressed="${i === metricIndex}" data-metric="${i}">
      <small>${t(...metrics[i])}</small><strong>${energy(value)}</strong>
    </button>`
  ).join("");
  renderPanels();
  drawChart();
}

function renderPanels() {
  const row = $("panels");
  row.classList.toggle("expanded", expanded);
  $("allPanels").textContent = expanded ? t("Show Less","কম দেখুন") : t("View All","সব দেখুন");
  $("allPanels").setAttribute("aria-expanded", String(expanded));
  row.innerHTML = site().panels.map((_,i) =>
    `<button class="panel-card${i === panelIndex ? ' selected' : ''}" data-panel="${i}" aria-label="${panelId(i)} · ${energy(produced(i))}">
      <span class="panel-id">${panelId(i)}</span>
      <svg class="layer-icon" aria-hidden="true"><use href="#layers"/></svg>
      <span class="panel-badge"><svg aria-hidden="true" viewBox="0 0 12 12"><path d="M7 0 1 7h4l-1 5 7-7H7Z"/></svg>${[60,52,73,48][i]}%</span>
      <strong>${energy(produced(i))}</strong>
      <small>${t("Energy Produced","উৎপাদিত বিদ্যুৎ")}</small>
    </button>`
  ).join("");
  if (!expanded) {
    const active = row.children[panelIndex];
    if (active.offsetLeft < row.scrollLeft) {
      row.scrollLeft = active.offsetLeft;
    } else if (active.offsetLeft + active.offsetWidth > row.scrollLeft + row.clientWidth) {
      row.scrollLeft = active.offsetLeft + active.offsetWidth - row.clientWidth;
    }
  }
}
$("metrics").onclick = event => {
  const button = event.target.closest("[data-metric]");
  if (!button || metricIndex === Number(button.dataset.metric)) return;
  metricIndex = Number(button.dataset.metric);
  all("#metrics button").forEach(el => el.setAttribute("aria-pressed", String(button === el)));
  drawChart();
};
$("allPanels").onclick = () => {
  expanded = !expanded;
  renderPanels();
  motion.reveal($("panels"), 0, expanded ? -9 : 9);
  motion.reveal(document.querySelector(".monthly"), 0, expanded ? -12 : 12);
};
$("panels").onclick = event => {
  const button = event.target.closest("[data-panel]");
  if (!button) return;
  panelIndex = Number(button.dataset.panel);
  dashboardScroll = window.scrollY;
  roomIndex = 1;
  deviceIndex = 0;
  navigate("panel");
};

// Daily profiles sample 10:00–12:30. Longer ranges use dates or month names.
const profile = [52,39,50,33,36,61,53,45,59,44,35,40,79,80,61,78,67,47,50,68,54,59,62,38,36,53];
let series = [];
function tick(i) {
  if (period() === "month") return String(i+1).padStart(2,"0");
  if (period() === "year") {
    const month = Math.floor(i * 11 / 25);
    return new Date(2026,month,1).toLocaleDateString(t("en-US","bn-BD"),{month:"short"});
  }
  const mins = 600 + 6*i;
  return Math.floor(mins/60) + ":" + String(mins%60).padStart(2,"0");
}
function drawChart() {
  const phase = metricIndex * 5 + panelIndex*3 + siteIndex + ["week","day","month","year"].indexOf(period())*2;
  const total = panelData().values[metricIndex];
  series = profile.map((_,i) => {
    const n = profile[(i+phase)%profile.length];
    return {x: i*320/25, y: 100 - n, value: Math.round(total*n/100)};
  });
  let path = `M0 ${series[0].y}`;
  for (let i=1; i<series.length; i++) {
    const a=series[i-1], b=series[i], prev=series[i-2] || a, next=series[i+1] || b;
    path += ` C${a.x+4.26} ${a.y+(b.y-prev.y)/6} ${b.x-4.26} ${b.y-(next.y-a.y)/6} ${b.x} ${b.y}`;
  }
  $("curve").setAttribute("d", path);
  $("area").setAttribute("d", path + " L320 106H0Z");
  $("ticks").innerHTML = [0,5,10,15,20,25].map(i => `<span>${tick(i)}</span>`).join("");
  $("chart").classList.remove("show-reading");
  markReading();
}
function markReading() {
  const i = Number($("scrubber").value);
  const {x,y,value} = series[i];
  const xPct = x/3.2;
  $("cursor").style.left = xPct + "%";
  $("cursor").style.top = (100*y/106) + "%";
  $("cursorLine").setAttribute("d", `M${x} ${y}V103`);
  $("reading").textContent = tick(i) + " · " + energy(value);
  $("scrubber").setAttribute("aria-valuetext", t(...metrics[metricIndex]) + " " + $("reading").textContent);
  $("reading").style.left = Math.max(24,Math.min(76,xPct))+"%";
}
$("scrubber").oninput = () => {
  markReading();
  $("chart").classList.add("show-reading");
  clearTimeout(readingTimer);
  readingTimer = setTimeout(() => $("chart").classList.remove("show-reading"), 2200);
};

// Panel detail and room breakdown
function statLine(values) {
  return values.map((value,i) => `<div><small>${t(...metrics[i])}</small><strong>${energy(value)}</strong></div>`).join("");
}
function renderPanel() {
  const data = panelData();
  $("panelName").textContent = panelId(panelIndex);
  $("panelEnergy").textContent = energy(produced(panelIndex));
  $("panelStats").innerHTML = statLine(data.values);
  $("roomControls").innerHTML = rooms.map((room,i) =>
    `<button class="room-btn" data-room="${i}" aria-label="${t(...room.name)}" aria-pressed="${i===roomIndex}">${icon(room.icon)}</button>`
  ).join("");
  renderRoom();
}
function renderRoom() {
  const room = rooms[roomIndex], values = panelData().devices[roomIndex];
  const x = [60,150,240][roomIndex];
  $("stem").setAttribute("d", `M${x-14} 5 C${x-5} 35 ${x-10} 45 100 69 Q89 74 90 90 H210 Q211 74 200 69 C${x+10} 45 ${x+5} 35 ${x+14} 5Z`);
  $("roomName").textContent = t(...room.name);
  $("roomEnergy").textContent = energy(sum(values));
  $("deviceCount").textContent = t(values.length + " devices", fmt(values.length) + "টি ডিভাইস");
  $("devices").innerHTML = room.devices.map(([en,bn],i) =>
    `<button class="device" data-device="${i}" aria-haspopup="dialog" aria-pressed="${i===deviceIndex}">
      <span class="row">${t(en,bn)}${icon("dots")}</span>
      <strong>${energy(values[i])}</strong><small>${t("Energy Used","ব্যবহৃত বিদ্যুৎ")}</small>
    </button>`
  ).join("");
}
$("roomControls").onclick = event => {
  const button = event.target.closest("[data-room]");
  if (!button || roomIndex === Number(button.dataset.room)) return;
  const direction = Math.sign(Number(button.dataset.room) - roomIndex);
  roomIndex = Number(button.dataset.room);
  deviceIndex = 0;
  all(".room-btn").forEach(el => el.setAttribute("aria-pressed", String(el === button)));
  renderRoom();
  motion.reveal($("roomName"), direction * 6, 0);
  motion.reveal($("roomEnergy"), direction * 6, 0);
  motion.reveal($("devices"), direction * 12, 0);
};
$("devices").onclick = event => {
  const button = event.target.closest("[data-device]");
  if (!button) return;
  deviceIndex = Number(button.dataset.device);
  all(".device").forEach(el => el.setAttribute("aria-pressed", String(el === button)));
  navigate("device");
};

// The day view shows the demo meter's instantaneous readings. Longer periods
// retain the previous projection of 14 operating hours per day.
function renderFlow() {
  function value(power) {
    return flowDays === 1 ? power.toFixed(1) + " kW" : energy(Math.round(power*14*flowDays));
  }
  $("svgSolar").textContent = value(site().solar);
  $("svgGrid").textContent = value(site().grid);
  $("svgBuilding").textContent = value(site().demand);
  $("flowNote").textContent = flowDays === 1 ?
    t("Instantaneous power • Demo meter", "বর্তমান লোড • ডেমো মিটার") :
    t("Estimated from 14 operating hours per day.", "প্রতিদিন ১৪ ঘণ্টা ব্যবহারের ভিত্তিতে আনুমানিক হিসাব।");
}
$("flowPeriods").onclick = event => {
  const button = event.target.closest(".seg-btn");
  if (!button || flowDays === Number(button.dataset.days)) return;
  const previous = $("flowPeriods").querySelector('[aria-pressed="true"]');
  motion.glide($("flowPeriods"), previous, button);
  flowDays = Number(button.dataset.days);
  all(".seg-btn").forEach(el => el.setAttribute("aria-pressed", String(el === button)));
  renderFlow();
  ["svgSolar","svgGrid","svgBuilding","flowNote"].forEach(id => motion.reveal($(id)));
};

function actionKey() {
  return siteIndex === 0 ? "energyhub_last_action" : "energyhub_last_action_" + siteIndex;
}
function checked() { return all("#steps input:checked").length; }
function renderIncident() {
  const {expected, excess} = site();
  const power = value => value.toFixed(1) + " kW";
  $("actualPower").textContent = power(expected + excess);
  $("expectedPower").textContent = power(expected);
  $("excessPower").textContent = power(excess);
  const extra = excess.toLocaleString("bn-BD");
  $("alertMessage").textContent = "সন্ধ্যা ৬:৪৫-এ ভবনে স্বাভাবিকের চেয়ে " + extra +
    " kW বেশি বিদ্যুৎ খরচ হচ্ছে। " + reports[siteIndex].action[1];
}
function renderSteps() {
  $("progress").textContent = fmt(checked()) + " / " + fmt(3);
  const saved = read(actionKey());
  $("actionLog").textContent = saved ? "✓ " + saved : "";
}
$("steps").onchange = () => { renderSteps(); motion.reveal($("progress")); };
$("confirmAction").onclick = () => {
  const now = new Date().toLocaleTimeString([], {hour: "2-digit", minute: "2-digit"});
  const message = t(`Action logged (${checked()}/3 steps) · ${now}`, `লগ সেভ হয়েছে (${fmt(checked())}/৩ ধাপ) · ${now}`);
  const saved = save(actionKey(),message);
  renderSteps();
  $("toast").textContent = saved ? message : t("Could not save the log.", "লগ সেভ করা যায়নি।");
  $("toast").classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("toast").classList.remove("show"), 2600);
};

function calcSavings() {
  const baseline = Number($("baseSlider").value);
  const tariff = Number($("tariffSlider").value);
  const saved = Math.round(baseline * .15);
  $("baseOut").textContent = fmt(baseline) + " kWh";
  $("tariffOut").textContent = "৳" + fmt(tariff) + " / kWh";
  $("calcResult").textContent = fmt(saved) + " kWh • ৳" + fmt(saved * tariff) + t(" / mo"," / মাস");
  all(".calculator input").forEach(el => el.style.setProperty("--value", (el.value-el.min)*100/(el.max-el.min) + "%"));
}
$("baseSlider").oninput = $("tariffSlider").oninput = calcSavings;
const reports = [
  { name:["Campus B", "ক্যাম্পাস বি"], issue:["High after-hours load","অফিসের পরও বেশি লোড"], level:["High","জরুরি"], action:["Inspect AC and lights on the third floor.","৩য় তলার এসি ও লাইট পরীক্ষা করুন।"] },
  { name:sites[1].name, issue:["AC running past schedule","নির্ধারিত সময়ের পরও এসি চলছে"], level:["Medium","মাঝারি"], action:["Compare the AC timer with the last shift.","শেষ শিফটের সময়ের সঙ্গে এসির টাইমার মিলিয়ে দেখুন।"] },
  { name:sites[2].name, issue:["Idle equipment suspected","অব্যবহৃত যন্ত্র চালু থাকতে পারে"], level:["Check","যাচাই করুন"], action:["Check the standby load of idle machines.","অব্যবহৃত যন্ত্রের স্ট্যান্ডবাই লোড পরীক্ষা করুন।"] }
];
function renderAdmin() {
  $("portfolio").innerHTML = reports.map((report,i) =>
    `<button class="site-row" data-report="${i}" aria-haspopup="dialog">
     <span><strong>${t(...report.name)}</strong><small>${t(...report.issue)}</small></span>
     <span class="flag">${t(...report.level)}</span></button>`
  ).join("");
  calcSavings();
}
$("portfolio").onclick = event => {
  const button = event.target.closest("[data-report]");
  if (button) navigate("report", Number(button.dataset.report));
};

function renderAll() {
  renderHeader();
  renderOverview();
  renderSavings();
  renderFlow();
  renderIncident();
  renderSteps();
  renderAdmin();
  if (!$("detail").hidden) renderPanel();
}

// Detail pages and sheets use WebView history so Android Back and the on-screen
// back buttons pop the same layer. Switching primary tabs does not pile up entries.
let pickerAnchor = null;
function placePicker() {
  if (!pickerAnchor) return;
  const sheet = $("sheet");
  const rect = pickerAnchor.parentElement.getBoundingClientRect();
  const limit = window.innerHeight - sheet.offsetHeight - 8;
  const y = rect.bottom + 8 <= limit ? rect.bottom + 8 : rect.top - sheet.offsetHeight - 8;
  sheet.style.top = Math.max(8, Math.min(y, limit)) + "px";
  const anchor = pickerAnchor.getBoundingClientRect();
  const x = anchor.left + anchor.width / 2 - sheet.offsetLeft;
  sheet.style.transformOrigin = x + "px " + (y < rect.top ? "bottom" : "top");
}
window.addEventListener("resize", placePicker);

function showSheet(view, index) {
  motion.stop($("sheet"));
  all("#sheet .glider").forEach(motion.stop);
  $("sheet").style.removeProperty("top");
  $("sheet").style.removeProperty("transform-origin");
  const data = panelData();
  const info = (label,value) => `<div class="sheet-info"><span>${label}</span><strong>${value}</strong></div>`;
  let title, body = "";
  if (view === "sites") {
    pickerAnchor = $("sitePicker");
    title = t("Choose a site", "সাইট বেছে নিন");
    body = sites.map((item,i) =>
      `<button data-site="${i}" aria-pressed="${i===siteIndex}">${icon(item.icon)}${t(...item.name)}</button>`
    ).join("");
  } else if (view === "periods") {
    pickerAnchor = $("range");
    title = t("Production period", "উৎপাদনের সময়সীমা");
    body = Object.keys(periods).map(key =>
      `<button data-period="${key}" aria-pressed="${key===period()}">${t(...periods[key])}</button>`
    ).join("");
  } else if (view === "settings") {
    title = $("settingsButton").getAttribute("aria-label");
  } else if (view === "options") {
    title = t("Choose a panel", "প্যানেল বেছে নিন");
    body = site().panels.map((_,i) =>
      `<button class="choice" data-choose="${i}" aria-pressed="${i===panelIndex}">${panelId(i)}
       <span>${energy(produced(i))} ${i===panelIndex ? "✓" : ""}</span></button>`
    ).join("");
  } else if (view === "statistics") {
    title = panelId(panelIndex) + " · " + periodName();
    body = `<div class="stat-line">${statLine(data.values)}</div><h3>${t("Room consumption","রুমভিত্তিক ব্যবহার")}</h3>` +
      rooms.map((room,i) => info(t(...room.name),energy(sum(data.devices[i])))).join("") +
      info(t("Total consumed","মোট ব্যবহার"), energy(data.values[1])) +
      `<p>${t("Illustrative solar and device data for ","সোলার ও ডিভাইসের নমুনা তথ্য • ")}${siteLabel()}</p>`;
  } else if (view === "device") {
    const room = rooms[roomIndex], values=data.devices[roomIndex], value=values[deviceIndex];
    title = t(...room.devices[deviceIndex]);
    body = `<strong class="big-number">${energy(value)}</strong>` +
      info(t("Room","রুম"), t(...room.name)) + info(t("Period","সময়সীমা"),periodName()) +
      info(t("Share of room usage","রুমের মোট ব্যবহারের অংশ"),fmt(100*value/Math.max(1,sum(values))) + "%") +
      info(t("Panel","প্যানেল"),panelId(panelIndex));
  } else if (view === "report") {
    const report = reports[index];
    title = t(...report.name);
    body = info(t(...report.issue),t(...report.level)) + `<p>${t(...report.action)}</p>`;
  } else return;
  $("sheetTitle").textContent = title;
  $("settingsPanel").hidden = view !== "settings";
  $("sheetBody").hidden = view === "settings";
  $("sheet").classList.toggle("picker", Boolean(pickerAnchor));
  $("sheetBody").classList.toggle("segments", Boolean(pickerAnchor));
  $("sheetBody").innerHTML = body;
  sheetReturnFocus = pickerAnchor || document.activeElement;
  document.body.classList.add("modal-open");
  document.body.classList.toggle("picking", Boolean(pickerAnchor));
  $("settingsButton").setAttribute("aria-expanded", String(view === "settings"));
  $("sheet").showModal();
  $("sheet").scrollTop = 0;
  if (pickerAnchor) {
    pickerAnchor.setAttribute("aria-expanded", "true");
    placePicker();
    $("sheetBody").querySelector('[aria-pressed="true"]').focus({preventScroll:true});
  }
  motion.openSheet($("sheet"), view === "settings" ? $("settingsPanel") : $("sheetBody"));
}
function setTab() {
  const buttons = all(".nav-btn");
  const from = buttons.find(button => button.hasAttribute("aria-current"));
  const to = buttons.find(button => button.getAttribute("aria-controls") === "tab-" + tab);
  if (from !== to) {
    const direction = Math.sign(buttons.indexOf(to) - buttons.indexOf(from));
    motion.glide(to.parentElement, from.querySelector(".ico"), to.querySelector(".ico"));
    const previous = document.querySelector(".screen.active");
    const next = $("tab-" + tab);
    if ($("detail").hidden) motion.switchPage(previous, next, direction);
    else motion.reveal(next, direction * 13, 0);
    from.removeAttribute("aria-current");
    to.setAttribute("aria-current", "page");
  }
  all(".screen").forEach(section => section.classList.toggle("active", section.id === "tab-" + tab));
  $("toast").classList.remove("show");
}
function switchTab(btn) {
  tab = btn.getAttribute("aria-controls").slice(4);
  if (!$("detail").hidden) {
    history.back();
    return;
  }
  setTab();
  window.scrollTo(0,0);
}
function renderRoute() {
  const state = history.state || {view:"root"};
  if ($("sheet").open) {
    motion.closeSheet($("sheet"), $("settingsPanel").hidden ? $("sheetBody") : $("settingsPanel"));
    if (pickerAnchor) {
      pickerAnchor.setAttribute("aria-expanded", "false");
      pickerAnchor = null;
    }
    document.body.classList.remove("modal-open","picking");
    $("settingsButton").setAttribute("aria-expanded", "false");
    if (sheetReturnFocus && sheetReturnFocus.isConnected) sheetReturnFocus.focus({preventScroll:true});
  }
  if (state.view !== "root" && state.view !== "panel") {
    showSheet(state.view, state.index);
    return;
  }
  const detail = state.view === "panel";
  const changed = detail === $("detail").hidden;
  if (detail) tab = "overview";
  setTab();
  $("masthead").hidden = $("dashboard").hidden = detail;
  $("detail").hidden = !detail;
  if (detail && (changed || $("panelName").textContent !== panelId(panelIndex))) {
    renderPanel();
    motion.reveal($("detail"), 0, changed ? 18 : 7);
  }
  else if (changed) renderOverview();
  if (changed) {
    window.scrollTo(0,!detail && tab === "overview" ? dashboardScroll : 0);
    if (!detail && tab === "overview") motion.reveal($("dashboard"), 0, -12);
  }
}
function navigate(view,index) {
  history.pushState({view,index}, "", "#" + view);
  renderRoute();
}
$("sheetBody").onclick = event => {
  const button = event.target.closest("button");
  if (!button) return;
  if (pickerAnchor) {
    const old = $("sheetBody").querySelector('[aria-pressed="true"]');
    motion.glide($("sheetBody"), old, button, true);
    old.setAttribute("aria-pressed", "false");
    button.setAttribute("aria-pressed", "true");
  }
  if (button.hasAttribute("data-site")) selectSite(Number(button.dataset.site));
  if (button.hasAttribute("data-period") && period() !== button.dataset.period) {
    $("range").value = button.dataset.period;
    renderOverview();
    ["produced","ticks","metrics","panels"].forEach(id => motion.reveal($(id)));
  }
  if (button.hasAttribute("data-choose") && panelIndex !== Number(button.dataset.choose)) {
    panelIndex = Number(button.dataset.choose);
    deviceIndex = 0;
  }
  history.back();
};
$("sitePicker").onclick = () => navigate("sites");
$("range").onclick = () => navigate("periods");
$("settingsButton").onclick = () => navigate("settings");
$("statistics").onclick = () => navigate("statistics");
$("more").onclick = () => navigate("options");
$("dismiss").onclick = $("back").onclick = () => history.back();
$("sheet").addEventListener("cancel", e => { e.preventDefault(); history.back(); });
$("sheet").addEventListener("click", e => {
  if (e.target !== $("sheet")) return;
  const box = $("sheet").getBoundingClientRect();
  if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) history.back();
});
// Keep text inert on a long press without cancelling scrolling or range input.
document.addEventListener("selectstart", e => e.preventDefault());
document.addEventListener("contextmenu", e => e.preventDefault());
if ("scrollRestoration" in history) history.scrollRestoration = "manual";
window.addEventListener("popstate", renderRoute);
applyTheme();
syncSettings();
translate();
renderRoute();
