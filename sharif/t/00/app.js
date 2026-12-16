"use strict";
const $ = (s) => document.querySelector(s),
  app = $("#app"),
  dlg = $("#dlg"),
  esc = (x) =>
    String(x ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    ),
  num = (x) => String(x).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[d]),
  money = (n) => Number(n || 0).toLocaleString("fa-IR"),
  uid = () => Array.from(crypto.getRandomValues(new Uint32Array(3))).join("-");
const today = () => new Date(Date.now() + 12600000).toISOString().slice(0, 10),
  date = (d, offset = 0) =>
    new Date(Date.parse(d) + 86400000 * offset).toISOString().slice(0, 10),
  fa = (d) =>
    d
      ? new Date(d + "T12:00Z").toLocaleDateString("fa-IR", {
          day: "numeric",
          month: "long",
          year: "numeric",
        })
      : "تعیین نشده";
const icons = [
  "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  "M4 4h16v13H9l-5 4z M8 9h8 M8 13h5",
  "M4 3h16v18H4z M8 8h8 M8 12h8 M8 16h4",
  "M3 4h18v16H3z M9 4v16 M15 4v16",
  "M3 5h18v16H3z M3 10h18 M8 3v4 M16 3v4 M8 15h2 M14 15h2",
  "M2 8l10-5 10 5-10 5z M6 11v6q6 5 12 0v-6 M22 8v8",
  "M15 21v-2a6 6 0 00-12 0v2 M13 7a4 4 0 11-8 0 4 4 0 018 0 M17 4q6 3 0 7 M18 14q4 2 3 7",
  "M3 6h17v15H3z M3 6l14-4v4 M21 12h-6v4h6z",
  "M4 3h16v18H4z M8 9l2 2 6-5 M8 16h8",
  "M4 5h16v14H4z M4 8l8 6 8-6",
  "M3 12a9 9 0 1018 0 9 9 0 10-18 0 M3 12h18 M12 3q-8 9 0 18 8-9 0-18",
  "M4 16v5h16v-5 M12 3v13 M7 11l5 5 5-5",
  "M12 5v14 M5 12h14",
  "M15 5l-7 7 7 7",
  "M4 12l5 5L20 6",
  "M5 5l14 14M19 5L5 19",
  "M3 6h18 M3 12h18 M3 18h18",
  "M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1114 0 M14 10a2 2 0 11-4 0 2 2 0 014 0",
  "M4 20l5-1L21 7l-4-4L5 15z M14 6l4 4",
  "M5 11h14v10H5z M8 11V7a4 4 0 018 0v4",
  "M3 12a9 9 0 1018 0 9 9 0 10-18 0 M12 7v5l3 2",
];
const ic = (i) =>
  '<svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true"><path d="' +
  icons[i] +
  '"/></svg>';
const pages = [
  "نمای کلی",
  "میز دکتر تقوی",
  "طراحی رویداد",
  "کانبان اجرا",
  "برنامه روز",
  "اساتید و منتورها",
  "تیم و نقش‌ها",
  "بودجه و پرداخت",
  "تدارکات و رسانه",
  "ثبت‌نام و گواهی",
  "صفحه شرکت‌کننده",
  "داده و سوابق",
];
const btn = (label, action, c = "") =>
    '<button class="' + c + '" onclick="' + action + '">' + label + "</button>",
  tag = (t, c = "") => '<span class="tag ' + c + '">' + esc(t) + "</span>";
const brand =
  '<div class="brand"><svg viewBox="0 0 44 44" width="43" height="43"><rect width="44" height="44" rx="14" fill="#11544f"/><path d="M9 29L22 11l13 18M15 32l7-10 7 10" fill="none" stroke="#adf1d7" stroke-width="3"/><circle cx="32" cy="12" r="3" fill="#ffb562"/></svg><div><strong>دفتر شریف</strong><small>آینده‌پژوهی و نوآوری اجتماعی</small></div></div>';
function make(title, org, type, day, sample = false) {
  let j = types.indexOf(type),
    aud = sample ? "مدیران تولید و توسعه طرح" : "",
    goal = sample
      ? "هر تیم یک ایدهٔ فیلم را در دو آیندهٔ متفاوت می‌آزماید و برای تصمیم تولید، یک برگهٔ پیشنهاد می‌نویسد."
      : "";
  return {
    id: uid(),
    title,
    org,
    type,
    day,
    aud,
    goal,
    issue: sample
      ? "با تغییر عادت تماشای نسل جوان، کدام طرح ارزش سرمایه‌گذاری دارد؟"
      : "",
    venue: sample ? "تهران، سالن پیشنهادی سوره" : "",
    cap: 30,
    price: 0,
    limit: 0,
    questions: [
      [
        "عنوان دوره را چطور نهایی کنیم؟",
        title,
        sample ? "آینده‌های سینمای ایران" : "عنوان جایگزین",
      ],
      ["کدام قالب مناسب‌تر است؟", type, ...types.filter((t) => t !== type)],
      [
        "مدل دریافت هزینه چه باشد؟",
        "قرارداد سازمانی",
        "شهریه فردی",
        "با حمایت مالی",
      ],
      [
        "شهریه پیشنهادی هر نفر چقدر باشد؟",
        "یک میلیون تومان",
        "دو میلیون تومان",
        "پس از برآورد هزینه",
      ],
      ["زمان پیشنهادی مناسب است؟", fa(day), "تغییر تاریخ"],
      ["مخاطب اصلی چه کسانی باشند؟", aud || org, "گروه ترکیبی"],
    ].map(([name, ...opts]) => ({
      name,
      opts: opts.join("\n"),
      owner: "دکتر تقوی",
      id: uid(),
    })),
    tasks: [
      ...plan,
      [
        ["تکثیر کاربرگ تیم‌ها", 3, -3],
        ["گردآوری پرسش‌های پیش از نشست", 7, -3],
        ["تطبیق پنل‌ها و مدیریت سالن‌های هم‌زمان", 4, -5],
      ][j],
    ].map(([name, r, offset], i) => ({
      name,
      owner: roles[r][0],
      offset,
      due: date(day, offset),
      state: sample ? [3, 1, 1, 2, 1][i] || 0 : 0,
      id: uid(),
    })),
    slots: [
      "پذیرش و معارفه",
      "صورت مسئله و شواهد",
      "تنفس و پذیرایی",
      ["کار گروهی روی سناریوها", "سخنرانی و پرسش آزاد", "نشست تخصصی دوم"][j],
      ["ارائه تیم‌ها و بازخورد", "جمع‌بندی نکات کلیدی", "گزارش دبیران نشست"][j],
    ].map((name, i) => ({
      name,
      start: ["08:30", "09:00", "10:15", "10:30", "11:45"][i],
      end: ["09:00", "10:15", "10:30", "11:45", "12:30"][i],
      owner: ["پذیرش", "استاد", "پذیرایی", "دبیر علمی", "مجری"][i],
    })),
    team: roles.map(([name, period, job, rate, dress, needs]) => ({
      name,
      period,
      job,
      rate,
      dress,
      needs,
    })),
    ops: operations.map(([name, owner, desc]) => ({
      name,
      owner,
      desc,
      status: "باز",
    })),
    talks: [],
    costs: [],
    people: [],
    history: [],
  };
}
const demo = () => [
  make(
    "آینده‌پژوهی در سینما",
    "مرکز سینمایی سوره",
    "کارگاه",
    date(today(), 35),
    true,
  ),
  make(
    "آینده تحولات مالیاتی و حقوقی",
    "مجموعه مالیاتی و حقوقی • پیشنهادی",
    "سمینار",
    date(today(), 50),
  ),
];
const lab = /\/t\/\d+\//.test(location.pathname),
  key = "sharif-" + (lab ? "00" : "main"),
  token = location.hash.match(/^#join=([a-f0-9]{48})$/)?.[1],
  api = lab ? "../../api.php" : "api.php";
function initial() {
  try {
    return JSON.parse(localStorage.getItem(key) || "null") || demo();
  } catch {
    return demo();
  }
}
let events = initial(),
  index = 0,
  e = events[0],
  page = 0,
  mode = "local",
  rev = 0,
  secret = token || "",
  busy = false,
  timer,
  guest,
  filter = "",
  draft;
function toast(t) {
  if (dlg.open) {
    let box = dlg.querySelector(".error");
    if (!box) {
      box = document.createElement("p");
      box.className = "error";
      dlg.prepend(box);
    }
    box.textContent = t;
    box.scrollIntoView({ block: "center" });
    return;
  }
  $("#msg").textContent = t;
  clearTimeout(timer);
  timer = setTimeout(() => ($("#msg").textContent = ""), 4200);
}
function modal(title, body) {
  dlg.innerHTML =
    "<header><h2>" +
    esc(title) +
    "</h2>" +
    btn(ic(15), "dlg.close()", "icon close") +
    "</header>" +
    body;
  dlg.querySelector(".close").ariaLabel = "بستن";
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
}
async function request(action, data = {}, file) {
  let form = new FormData();
  form.append("payload", JSON.stringify({ action, secret, rev, ...data }));
  if (file) form.append("file", file);
  let res = await fetch(api, {
      method: "POST",
      body: form,
      cache: "no-store",
      credentials: "omit",
    }),
    r;
  try {
    r = await res.json();
  } catch {
    throw Error("پاسخ سرور معتبر نیست. اتصال یا اندازه فایل را بررسی کنید.");
  }
  if (!res.ok) throw Error(r.error || "ذخیره نشد");
  return r;
}
async function loadOnline(s) {
  if (busy) return;
  secret = s;
  try {
    let r = await request("load");
    rev = r.rev;
    mode = r.role;
    if (mode === "admin") {
      events = r.events.length ? r.events : structuredClone(events);
      index = 0;
      e = events[0];
      page = 0;
      if (!r.events.length)
        setTimeout(
          () =>
            toast(
              "فضای آنلاین خالی است. اولین ذخیره، این برنامه‌ها را منتقل می‌کند.",
            ),
          100,
        );
    } else guest = r.event;
    dlg.close();
    render();
  } catch (x) {
    if (token) app.innerHTML = "<main>" + esc(x.message) + "</main>";
    toast(x.message);
  }
}
async function save(why, file, tid) {
  if (busy) return;
  busy = true;
  try {
    if (mode === "local" || mode === "admin") {
      e.history.unshift({ why, at: new Date().toLocaleString("fa-IR") });
      e.history = e.history.slice(0, 200);
      if (mode === "local") localStorage.setItem(key, JSON.stringify(events));
      else {
        let r = await request("save", { events, tid, event: e.id }, file);
        rev = r.rev;
        events = r.events;
        e = events[index];
      }
    } else {
      let r = await request("reply", { event: guest }, file);
      rev = r.rev;
      guest = r.event;
    }
    dlg.close();
    render();
    toast(mode === "local" ? "در این مرورگر ذخیره شد" : "در سامانه ذخیره شد");
  } catch (x) {
    let p = JSON.parse(draft);
    if (mode === "admin" || mode === "local") {
      events = p;
      index = events.findIndex((a) => a.id === e.id);
      if (index < 0) index = 0;
      e = events[index];
    } else guest = p;
    toast(x.message);
    render();
  } finally {
    busy = false;
  }
}
function go(n) {
  if (busy) return;
  page = n;
  filter = "";
  dlg.close();
  render();
  scrollTo(0, 0);
}
function nav() {
  return pages
    .map(
      (p, i) =>
        ([2, 5, 9].includes(i) ? "<hr>" : "") +
        btn(
          ic(i) + p + (i === 1 ? "<b>" + num(pending().length) + "</b>" : ""),
          "go(" + i + ")",
          page === i ? "on" : "",
        ),
    )
    .join("");
}
function pending() {
  return e.questions.filter((q) => !q.answer);
}
function menu() {
  modal("بخش‌های سامانه", "<nav>" + nav() + "</nav>");
}
function change(i) {
  if (busy) return;
  index = +i;
  e = events[index];
  go(0);
}
function render() {
  draft = JSON.stringify(guest || events);
  if (guest) {
    visitor();
    return;
  }
  app.innerHTML =
    "<aside>" +
    brand +
    "<nav>" +
    nav() +
    "</nav><footer>" +
    office +
    "<br>" +
    parentOrg +
    '</footer></aside><main><div class="bar">' +
    btn(ic(16), "menu()", "icon mobile") +
    '<select aria-label="انتخاب رویداد" onchange="change(this.value)">' +
    events
      .map(
        (a, i) =>
          '<option value="' +
          i +
          '" ' +
          (index === i ? "selected" : "") +
          ">" +
          esc(a.org || a.title) +
          " · " +
          esc(a.title) +
          "</option>",
      )
      .join("") +
    "</select>" +
    btn(ic(12) + "<span>رویداد جدید</span>", "design(true)", "primary new") +
    btn(
      ic(19) + (mode === "local" ? "نسخه محلی" : "مدیر آنلاین"),
      "account()",
      "account",
    ) +
    '</div><div class="wrap"><div class="heading"><h1>' +
    pages[page] +
    "</h1><small>" +
    fa(today()) +
    '</small></div><div id="view"></div></div></main><div class="bottom">' +
    [0, 1, 3, 4, 16]
      .map((n, i) =>
        btn(
          ic(n) + ["خانه", "تصمیم‌ها", "کانبان", "زمان‌بندی", "بیشتر"][i],
          i === 4 ? "menu()" : "go(" + n + ")",
          page === n ? "on" : "",
        ),
      )
      .join("") +
    "</div>";
  $(".new").ariaLabel = "رویداد جدید";
  $(".mobile").ariaLabel = "فهرست";
  $("#view").innerHTML = [
    home,
    decisions,
    designView,
    board,
    schedule,
    () => listing("talks"),
    () => listing("team"),
    budget,
    () => listing("ops"),
    people,
    () => landing(e),
    dataView,
  ][page]();
}
function hero(a) {
  let d = Math.round((Date.parse(a.day) - Date.parse(today())) / 86400000);
  return (
    '<section class="hero"><div>' +
    tag(a.type, "glass") +
    " " +
    esc(a.org) +
    "<h2>" +
    esc(a.title) +
    '</h2><div class="meta">' +
    ic(4) +
    fa(a.day) +
    ic(17) +
    esc(a.venue || "مکان در دست بررسی") +
    '</div><div class="count"><strong>' +
    num(Math.abs(d)) +
    "</strong> " +
    (d > 0 ? "روز تا برگزاری" : d === 0 ? "امروز" : "روز از رویداد گذشته") +
    "</div></div></section>"
  );
}
const panel = (title, body, act = "") =>
    '<section class="card"><header><h2>' +
    title +
    "</h2>" +
    act +
    "</header>" +
    body +
    "</section>",
  more = (n) => btn("مشاهده همه " + ic(13), "go(" + n + ")", "link");
function qrow(q, i) {
  return btn(
    "<em>" +
      ic([2, 0, 7, 4, 6][i] ?? 1) +
      "</em><div><strong>" +
      esc(q.name) +
      "</strong><small>" +
      esc(
        (q.answer
          ? q.answer +
            (q.comment ? " · " + q.comment : "") +
            " · " +
            (q.source || "")
          : "") || q.opts.split("\n").slice(0, 2).join("  ·  "),
      ) +
      "</small></div>" +
      ic(13),
    "answer(" + i + ")",
    "row",
  );
}
function focusTasks() {
  let late = e.tasks.filter((t) => +t.state !== 3 && t.due < today()).length,
    open = e.talks.filter(
      (t) => t.select === "منتخب" && t.stage !== "تأیید نهایی",
    ).length;
  return late || open
    ? '<div class="tools">' +
        (late ? btn(tag(num(late) + " کار عقب‌افتاده", "warm"), "go(3)") : "") +
        (open
          ? btn(
              tag(num(open) + " پرونده مدرس در انتظار تأیید", "warm"),
              "go(5)",
            )
          : "") +
        "</div>"
    : "";
}
function home() {
  let done = e.tasks.filter((t) => +t.state === 3).length,
    total = e.tasks.length,
    pct = Math.round((done * 100) / (total || 1));
  return (
    hero(e) +
    focusTasks() +
    '<div class="grid">' +
    panel(
      "تصمیم‌های دکتر تقوی " + tag(num(pending().length), "warm"),
      pending()
        .slice(0, 3)
        .map((q) => qrow(q, e.questions.indexOf(q)))
        .join("") || "همه پرسش‌ها پاسخ دارند.",
      more(1),
    ) +
    panel(
      "آمادگی اجرا",
      '<div class="ring" style="--pct:' +
        pct +
        '%"><div><strong>' +
        num(pct) +
        '٪</strong><small>تکمیل کارها</small></div></div><div class="legend">' +
        [3, 1, 2, 0]
          .map(
            (i) =>
              '<div><i class="s' +
              i +
              '"></i>' +
              phases[i] +
              " <b>" +
              num(e.tasks.filter((t) => +t.state === i).length) +
              "</b></div>",
          )
          .join("") +
        "</div>",
      btn(ic(3), "go(3)", "link"),
    ) +
    "</div>" +
    panel(
      "نزدیک‌ترین موعدها",
      e.tasks
        .filter((t) => +t.state !== 3)
        .sort((a, b) => a.due.localeCompare(b.due))
        .slice(0, 4)
        .map((t) =>
          btn(
            '<i class="s' +
              t.state +
              '"></i><div>' +
              esc(t.name) +
              "<small>" +
              esc(t.owner) +
              "</small></div>" +
              tag(fa(t.due), t.due < today() ? "warm" : "") +
              ic(13),
            "edit('tasks'," + e.tasks.indexOf(t) + ")",
            "row",
          ),
        )
        .join("") || "کاری باقی نمانده است.",
      more(3),
    )
  );
}

const schema = {
  questions:
    "name|پرسش*;opts|گزینه‌ها، هرکدام در یک خط*|area;owner|تصمیم‌گیر;note|زمینه و پیشنهاد من|area;due|مهلت|date",
  tasks:
    "name|کار*;owner|مسئول*;due|موعد*|date;state|مرحله|state;note|معیار تحویل و مدرک انجام|area;report|گزارش مسئول|area;review|نظر بازبین و اصلاح لازم|area;route|مسیر تأیید|route",
  slots:
    "name|عنوان بخش*;start|شروع*|time;end|پایان*|time;owner|مسئول یا استاد;room|سالن;needs|تجهیزات و سناریوی اجرا|area",
  team: "name|نقش*;person|نام مسئول;contact|تلفن و راه ارتباط;period|از چه زمانی تا چه زمانی;job|شرح کار|area;rate|مبنای دستمزد;dress|پوشش;needs|تجهیزات;backup|جانشین",
  talks:
    "name|نام و نام خانوادگی*;kind|نقش|kind;stage|وضعیت|stage;select|انتخاب|select;contact|راه ارتباط;reason|دلیل انتخاب|area;owner|مسئول هماهنگی;next|تماس بعدی|date;log|سابقه تماس و توافق‌ها|area;fee|مبلغ توافق به تومان|number;deadline|موعد تحویل|date;rehearsal|زمان تمرین|datetime-local;feedback|نظر دبیر علمی|area",
  ops: "name|موضوع*;status|وضعیت|status;owner|مسئول;due|مهلت|date;vendor|تأمین‌کننده یا مرجع;contact|تلفن و نشانی;src|لینک دارایی یا کانال|url;desc|معیار کیفیت و دستور کار|area;copy|متن آماده انتشار یا نتیجه کنترل|area",
  costs:
    "name|ردیف هزینه*;owner|ذی‌نفع;amount|بودجه به تومان*|number;actual|هزینه قطعی|number;paid|پرداخت‌شده|number;due|موعد پرداخت|date;note|مبنای محاسبه و شناسه رسید",
  people:
    "name|نام و نام خانوادگی*;contact|راه تماس*;needs|نیاز دسترسی یا پذیرایی;status|وضعیت|attendance;paid|پرداختی به تومان|number;cert|شناسه گواهی;follow|پیگیری و ارزیابی روز سی‌ام|area",
};
const bio =
  "bio|معرفی کوتاه|area;photo|پیوند عکس مجاز|url;topic|عنوان ارائه;outline|سرفصل و زمان‌بندی|area;exercise|تمرین و خروجی قابل سنجش|area;slides|پیوند فایل ارائه|url;reply|پاسخ به دعوت و زمان‌های ممکن|area";
const designs =
  "title|عنوان*;org|سازمان هدف*;type|قالب|type;day|روز برگزاری*|date;venue|محل;address|نشانی و دسترسی;aud|مخاطبان;issue|مسئله سازمان|area;goal|دستاورد قابل مشاهده|area;cap|ظرفیت*|number;price|شهریه فردی به تومان|number;pricing|توضیح قیمت یا قرارداد;limit|سقف بودجه به تومان|number;phone|تماس عمومی;certificate|شرط و مرجع صدور مدرک;terms|شرایط انصراف و حریم خصوصی|area;poster|نشانی پوستر|url;clip|نشانی کلیپ|url";
const options = {
  type: types,
  state: phases,
  stage: stages,
  kind: ["استاد", "منتور", "دبیر نشست"],
  select: ["در بررسی", "منتخب", "ذخیره"],
  status: ["باز", "در پیگیری", "نیازمند بازبینی", "تأیید شد"],
  attendance: ["درخواست", "انتظار", "ثبت قطعی", "حاضر", "گواهی صادر شد", "لغو"],
  route: [
    "مسئول ← مدیر اجرا",
    "مسئول ← دبیر علمی ← دکتر تقوی",
    "مسئول ← مدیر اجرا ← دکتر تقوی",
  ],
};
function fields(spec, obj) {
  return spec
    .split(";")
    .map((s) => {
      let [k, l, t = "text"] = s.split("|"),
        v = obj[k] ?? "",
        at =
          ' name="' +
          k +
          '" ' +
          (l.endsWith("*") ? "required" : "") +
          (t === "number" ? ' min="' + (k === "cap" ? 1 : 0) + '"' : "");
      return (
        "<label>" +
        l +
        (options[t]
          ? "<select " +
            at +
            ">" +
            options[t]
              .map(
                (x, i) =>
                  "<option " +
                  ((t === "state" ? +v === i : v === x) ? "selected" : "") +
                  ' value="' +
                  (t === "state" ? i : x) +
                  '">' +
                  x +
                  "</option>",
              )
              .join("") +
            "</select>"
          : t === "area"
            ? '<textarea rows="3" ' + at + ">" + esc(v) + "</textarea>"
            : "<input " + at + ' type="' + t + '" value="' + esc(v) + '">') +
        (t === "date"
          ? "<small>" + fa(v) + " · انتخاب تاریخ میلادی</small>"
          : "") +
        "</label>"
      );
    })
    .join("");
}
function form(title, html, fn, label = "ذخیره تغییرات", extra = "") {
  modal(
    title,
    "<form>" +
      html +
      '<p class="error"></p><div class="actions"><button class="primary">' +
      label +
      "</button></div></form>" +
      extra,
  );
  dlg.querySelectorAll("input[name=owner]").forEach((x) => {
    x.setAttribute("list", "owners");
    x.insertAdjacentHTML(
      "afterend",
      '<datalist id="owners">' +
        e.team
          .map(
            (t) =>
              '<option value="' +
              esc(t.person || t.name) +
              '">' +
              esc(t.name) +
              "</option>",
          )
          .join("") +
        "</datalist>",
    );
  });
  dlg.querySelector("form").onsubmit = async (ev) => {
    ev.preventDefault();
    if (busy) return;
    let o = Object.fromEntries(new FormData(ev.target));
    for (let k in o) if (typeof o[k] === "string") o[k] = o[k].trim();
    try {
      await fn(o);
    } catch (x) {
      dlg.querySelector(".error").textContent = x.message;
    }
  };
  dlg
    .querySelectorAll("input[type=date]")
    .forEach(
      (x) =>
        (x.onchange = () => (x.nextElementSibling.textContent = fa(x.value))),
    );
}
const info = () =>
  "<p>" + types.map((x, i) => x + " · " + typesInfo[i]).join("<br>") + "</p>";
function design(fresh = false) {
  form(
    fresh ? "رویداد جدید" : "ویرایش طرح",
    info() + fields(designs, fresh ? { day: date(today(), 45), cap: 30 } : e),
    (o) => {
      if (!o.title || !o.org) throw Error("نام برنامه و سازمان لازم است.");
      if (fresh) {
        e = Object.assign(make(o.title, o.org, o.type, o.day), o);
        index = events.push(e) - 1;
        page = 0;
      } else {
        if (
          o.type !== e.type &&
          confirm("برنامه روز و وظیفه اختصاصی با الگوی قالب جدید جایگزین شوند؟")
        ) {
          let template = make(o.title, o.org, o.type, o.day);
          e.slots = template.slots;
          let original = make(e.title, e.org, e.type, e.day).tasks.at(-1);
          let slot = e.tasks.findIndex(
            (t) => t.name === original.name && +t.state !== 3,
          );
          if (slot >= 0) e.tasks[slot] = template.tasks.at(-1);
          else e.tasks.push(template.tasks.at(-1));
        }
        if (o.day !== e.day)
          for (let t of e.tasks)
            if (t.offset != null && +t.state !== 3)
              t.due = date(o.day, t.offset);
        Object.assign(e, o);
      }
      return save("ذخیره طرح " + e.title);
    },
    fresh ? "ساخت رویداد" : "ذخیره طرح",
  );
}
function designView() {
  return (
    hero(e) +
    panel(
      "طرح پیشنهادی",
      info() +
        detail(designs, e) +
        "<p>با تغییر روز، موعد کارهای الگو جابه‌جا می‌شود. برای حفظ تصمیم‌های قبلی، پرسش‌ها و برنامه روز را جداگانه مرور کنید.</p>",
      btn(ic(18) + " ویرایش", "design()", "primary"),
    )
  );
}
function detail(spec, o) {
  return (
    "<dl>" +
    spec
      .split(";")
      .map((s) => {
        let [k, l] = s.split("|");
        return o[k]
          ? "<dt>" + l.replace("*", "") + "</dt><dd>" + esc(o[k]) + "</dd>"
          : "";
      })
      .join("") +
    "</dl>"
  );
}
const names = {
  questions: "پرسش",
  tasks: "کار",
  slots: "بخش",
  talks: "مدرس یا منتور",
  team: "نقش",
  ops: "مورد اجرایی",
  costs: "هزینه",
  people: "شرکت‌کننده",
};
const plus = (k) =>
  btn(ic(12) + " افزودن " + names[k], "edit('" + k + "')", "primary");
const upload =
  '<label>بارگذاری ارائه، PDF یا PPTX تا ۲۰ مگابایت<input type=file accept=".pdf,.pptx" id="file"></label>';
const fileLink = (t) =>
  t.file
    ? btn("دریافت فایل ارائه", "downloadTalk('" + t.id + "')", "link")
    : "";
async function downloadTalk(tid) {
  let data = new FormData();
  data.append(
    "payload",
    JSON.stringify({ secret, action: "download", event: e.id, tid }),
  );
  let r = await fetch(api, { method: "POST", body: data });
  if (!r.ok) return toast("فایل در دسترس نیست");
  download(
    await r.blob(),
    "slides." + (r.headers.get("X-Ext") === "pdf" ? "pdf" : "pptx"),
  );
}
function edit(k, i = -1) {
  if (busy) return;
  let old = e[k][i] || {
      id: uid(),
      due: e.day,
      owner: k === "questions" ? "دکتر تقوی" : "",
    },
    talk = k === "talks";
  form(
    names[k],
    fields(schema[k], old) +
      (talk
        ? fields(bio, old) +
          (mode === "admin" ? upload : "") +
          "<h3>کنترل کیفیت</h3>" +
          checks
            .map(
              (x, j) =>
                '<label class="choice"><input type=checkbox name="c' +
                j +
                '" ' +
                (old["c" + j] ? "checked" : "") +
                ">" +
                x +
                "</label>",
            )
            .join("")
        : ""),
    async (o) => {
      if (k === "questions" && !o.opts) throw Error("گزینه‌ها را بنویسید.");
      if (!o.name) throw Error("عنوان را کامل کنید.");
      let file = $("#file")?.files[0];
      if (file && file.size > 20971520)
        throw Error("حداکثر حجم ۲۰ مگابایت است.");
      if (talk) {
        checks.forEach((x, j) => (o["c" + j] = !!o["c" + j]));
        if (
          o.stage === stages[8] &&
          (!checks.every((x, j) => o["c" + j]) ||
            !o.outline ||
            !o.exercise ||
            !(o.slides || file || old.file))
        )
          throw Error(
            "برای تأیید نهایی، سرفصل، تمرین، فایل و هر هشت کنترل لازم است.",
          );
      }
      if (
        k === "slots" &&
        (o.end <= o.start ||
          e.slots.some(
            (x, j) =>
              j !== i &&
              (x.room || "") === o.room &&
              x.start < o.end &&
              o.start < x.end,
          ))
      )
        throw Error(
          "پایان باید پس از شروع باشد. تداخل سالن را نیز بررسی کنید.",
        );
      if (
        k === "people" &&
        confirmed(o) &&
        e.people.filter((p, j) => j !== i && confirmed(p)).length >= +e.cap
      )
        throw Error("ظرفیت پر است. فهرست انتظار را انتخاب کنید.");
      if (k === "tasks") {
        if (o.due !== old.due) o.offset = null;
        if (
          o.route.includes("دکتر") &&
          +o.state === 3 &&
          (!e.questions.some(
            (q) =>
              q.task === old.id &&
              q.answer === "تأیید" &&
              q.proof === JSON.stringify([o.name, o.note, o.report, o.review]),
          ) ||
            e.questions.some((q) => q.task === old.id && !q.answer))
        )
          throw Error(
            "ابتدا کار را به انتظار تأیید ببرید و پاسخ دکتر را بگیرید.",
          );
        if (+o.state === 2 && o.route.includes("دکتر") && !o.review)
          throw Error("نظر بازبین را وارد کنید.");
        if (
          +o.state === 2 &&
          o.route.includes("دکتر") &&
          !e.questions.some((q) => q.task === old.id && !q.answer)
        )
          e.questions.push({
            id: uid(),
            task: old.id,
            proof: JSON.stringify([o.name, o.note, o.report, o.review]),
            name: "تأیید " + o.name + "؟",
            opts: "تأیید\nنیاز به اصلاح",
            note: o.review + " " + o.note + " " + o.report,
            owner: "دکتر تقوی",
          });
      }
      if (
        k === "questions" &&
        old.answer &&
        (o.opts !== old.opts || o.name !== old.name)
      )
        throw Error("برای حفظ پاسخ ثبت‌شده، پرسش تازه بسازید.");
      e[k][i < 0 ? e[k].length : i] = { ...old, ...o };
      await save("ثبت " + names[k] + " · " + o.name, file, old.id);
    },
    "ذخیره",
    i < 0
      ? ""
      : (k === "tasks" ? invite("staff", old.id) : "") +
          (talk
            ? fileLink(old) +
              invite("teacher", old.id) +
              btn("متن پیگیری", "remind(" + i + ")", "link")
            : "") +
          btn("حذف " + names[k], "removeItem('" + k + "'," + i + ")", "danger"),
  );
}
function removeItem(k, i) {
  if (busy || !confirm("این مورد حذف شود؟")) return;
  let [o] = e[k].splice(i, 1);
  save("حذف " + o.name);
}
function remind(i) {
  let t = e.talks[i];
  modal(
    "پیام پیشنهادی",
    '<textarea rows="7">' +
      esc(
        "استاد گرامی، " +
          t.name +
          "، از همراهی شما در «" +
          e.title +
          "» سپاسگزاریم. برای اینکه فرصت کافی برای تمرین و پشتیبانی فنی داشته باشیم، امکان دارد تا " +
          fa(t.deadline) +
          " سرفصل، تمرین کاربردی و فایل ارائه را در صفحه اختصاصی ثبت فرمایید؟ اگر زمان دیگری مناسب است، با افتخار هماهنگ می‌کنیم. " +
          office,
      ) +
      "</textarea>",
  );
}
function invite(role, id = "") {
  return mode === "admin"
    ? btn(
        ic(10) + " ساخت پیوند اختصاصی",
        "share('" + role + "','" + id + "')",
        "link",
      )
    : btn(ic(19) + " ورود برای ساخت پیوند", "account()", "link");
}
function decideTitle(i) {
  let q = e.questions[i];
  if (!confirm("عنوان طرح به «" + q.answer + "» تغییر کند؟")) return;
  e.title = q.answer;
  save("اعمال تصمیم عنوان");
}
function decisions() {
  return (
    panel(
      "پرسش‌های باز و پاسخ‌ها",
      e.questions
        .map(
          (q, i) =>
            '<div class="pair">' +
            qrow(q, i) +
            (q.name === "عنوان دوره را چطور نهایی کنیم؟" &&
            q.answer &&
            q.answer !== e.title
              ? btn("اعمال عنوان", "decideTitle(" + i + ")", "link")
              : "") +
            btn(ic(18), "edit('questions'," + i + ")", "icon") +
            "</div>",
        )
        .join(""),
      plus("questions"),
    ) +
    panel(
      "همکاری با دکتر تقوی",
      "<p>فقط طرح، پرسش‌ها و گزینه‌های همین برنامه در پیوند دکتر قرار می‌گیرند. پاسخ‌ها برای اعمال در طرح به مدیر برمی‌گردند.</p>" +
        invite("doctor"),
    )
  );
}
function answer(i) {
  let a = guest || e,
    q = a.questions[i];
  form(
    "نظر دکتر تقوی",
    "<h3>" +
      esc(q.name) +
      "</h3><p>" +
      esc(q.note) +
      "</p>" +
      q.opts
        .split("\n")
        .filter(Boolean)
        .map(
          (x) =>
            '<label class="choice"><input type=radio name=answer value="' +
            esc(x) +
            '" ' +
            (q.answer === x ? "checked" : "") +
            ">" +
            esc(x) +
            "</label>",
        )
        .join("") +
      fields("other|پیشنهاد دیگر;comment|توضیح یا شرط تصویب|area", {
        comment: q.comment,
        other: q.opts.split("\n").includes(q.answer) ? "" : q.answer,
      }),
    async (o) => {
      if (!o.other && !o.answer)
        throw Error("یک گزینه یا پیشنهاد را ثبت کنید.");
      q.answer = o.other || o.answer;
      q.comment = o.comment;
      q.source = guest ? "پیوند دکتر" : "ثبت مدیر";
      await save("پاسخ · " + q.name + " · " + q.answer);
    },
    "ثبت نظر",
  );
}
function board() {
  return (
    '<div class="tools">' +
    plus("tasks") +
    btn("چک‌لیست", "checklist()", "link") +
    '</div><div class="board">' +
    phases
      .map(
        (p, j) =>
          '<section ondragover="event.preventDefault()" ondrop="move(event,' +
          j +
          ')"><h3><i class="s' +
          j +
          '"></i>' +
          p +
          "</h3>" +
          e.tasks
            .map((t, i) =>
              +t.state === j
                ? btn(
                    "<strong>" +
                      esc(t.name) +
                      "</strong><small>" +
                      esc(t.owner) +
                      "</small>" +
                      tag(fa(t.due), j !== 3 && t.due < today() ? "warm" : ""),
                    "edit('tasks'," + i + ")",
                    "ticket",
                  ).replace(
                    "<button",
                    "<button draggable=\"true\" ondragstart=\"event.dataTransfer.setData('text/plain','" +
                      i +
                      "')\"",
                  )
                : "",
            )
            .join("") +
          "</section>",
      )
      .join("") +
    "</div>"
  );
}
function move(ev, j) {
  ev.preventDefault();
  let x = ev.dataTransfer.getData("text/plain");
  if (!/^\d+$/.test(x) || !e.tasks[x] || busy) return;
  let t = e.tasks[x];
  if (t.route?.includes("دکتر") && j >= 2) {
    edit("tasks", +x);
    dlg.querySelector("[name=state]").value = j;
    return;
  }
  t.state = j;
  save("تغییر مرحله " + t.name + " به " + phases[j]);
}
function checklist() {
  form(
    "چک‌لیست اجرا",
    "<p>موارد نیازمند تصویب را از روی کارت کانبان پیگیری کنید.</p>" +
      e.tasks
        .map(
          (t, i) =>
            '<label class="choice"><input type=checkbox name="k' +
            i +
            '" ' +
            (+t.state === 3 ? "checked " : "") +
            (t.route?.includes("دکتر") ? "disabled" : "") +
            ">" +
            esc(t.name) +
            "</label>",
        )
        .join(""),
    (o) => {
      e.tasks.forEach((t, i) => {
        if (!t.route?.includes("دکتر"))
          t.state = o["k" + i] ? 3 : +t.state === 3 ? 1 : t.state;
      });
      return save("مرور چک‌لیست اجرا");
    },
  );
}
function schedule() {
  return panel("ترتیب اجرا · " + fa(e.day), slots(e, true), plus("slots"));
}
function slots(a, can = false) {
  return [...a.slots]
    .sort((a, b) => a.start.localeCompare(b.start))
    .map((s) => {
      let h =
        "<b dir=ltr>" +
        num(s.start + " – " + s.end) +
        "</b><div>" +
        esc(s.name) +
        "<small>" +
        esc(s.owner + " " + (s.room || "")) +
        "</small></div>";
      return can
        ? btn(h + ic(18), "edit('slots'," + a.slots.indexOf(s) + ")", "row")
        : '<div class="row">' + h + "</div>";
    })
    .join("");
}
function listing(k) {
  return panel(
    {
      ops: "تدارکات و رسانه",
      team: "راهنمای نقش‌ها",
      talks: "پرونده‌های علمی",
      costs: "ردیف‌های مالی",
      people: "فهرست شرکت‌کنندگان",
    }[k],
    e[k]
      .map((o, i) =>
        btn(
          "<div><strong>" +
            esc(o.name) +
            "</strong><small>" +
            esc(
              {
                team: o.job,
                ops: o.owner,
                talks: [o.kind, o.topic, fa(o.deadline)].join(" · "),
                costs: money(o.amount) + " تومان",
                people: o.contact,
              }[k],
            ) +
            "</small></div>" +
            tag(
              o.person ||
                o.stage ||
                o.status ||
                (k === "costs" ? money(o.paid) + " پرداخت" : "تعیین مسئول"),
            ) +
            ic(13),
          "edit('" + k + "'," + i + ")",
          "row",
        ),
      )
      .join("") ||
      (k === "talks"
        ? "<p>برای هر مدرس، دلیل انتخاب، سابقه دعوت و زمان تمرین را ثبت کنید. پس از ورود آنلاین، پیوند دریافت محتوا را از پرونده بسازید.</p>"
        : "<p>هنوز موردی ثبت نشده است.</p>"),
    plus(k),
  );
}
function budget() {
  let sum = (k) => e.costs.reduce((s, o) => s + Number(o[k] || 0), 0),
    fees = e.talks
      .filter((t) => t.select === "منتخب" && t.stage !== "انصراف")
      .reduce((s, t) => s + Number(t.fee || 0), 0);
  return (
    panel(
      "بودجه · تومان",
      detail(
        "cap|سقف;planned|برآورد با حق‌الزحمه منتخب‌ها;fees|سهم استادان و منتورها;rem|مانده برنامه‌ریزی;actual|قطعی ردیف‌ها;paid|پرداخت ردیف‌ها;income|شهریه دریافتی",
        {
          cap: money(e.limit),
          planned: money(sum("amount") + fees),
          fees: money(fees),
          rem: money(e.limit - sum("amount") - fees),
          actual: money(sum("actual")),
          paid: money(sum("paid")),
          income: money(e.people.reduce((s, p) => s + Number(p.paid || 0), 0)),
        },
      ) +
        "<p>مبلغ منتخب‌ها از پرونده مدرس می‌آید. برای تسویه آن‌ها ردیفی با برآورد صفر و هزینه قطعی بسازید.</p>",
      btn("تعیین سقف", "design()", "link"),
    ) + listing("costs")
  );
}
const confirmed = (p) => options.attendance.slice(2, 5).includes(p.status);
function people() {
  return (
    panel(
      "ظرفیت قطعی " + num(e.people.filter(confirmed).length + " از " + e.cap),
      invite("public"),
    ) + listing("people")
  );
}

function landing(a) {
  return (
    hero(a) +
    panel(
      "در این " + esc(a.type) + " چه به دست می‌آورید؟",
      "<p>" +
        esc(a.issue) +
        "</p><h3>" +
        esc(a.goal || typesInfo[types.indexOf(a.type)]) +
        "</h3>" +
        detail(
          "aud|مناسب برای;address|مسیر;pricing|هزینه;certificate|گواهی;terms|شرایط;phone|تماس",
          {
            ...a,
            pricing:
              a.pricing ||
              (+a.price ? money(a.price) + " تومان" : "در انتظار اعلام"),
          },
        ) +
        ["poster", "clip"]
          .map((k, i) =>
            /^https?:\/\//i.test(a[k])
              ? '<a target="_blank" rel="noopener noreferrer" href="' +
                esc(a[k]) +
                '">' +
                ["پوستر", "کلیپ"][i] +
                "</a> "
              : "",
          )
          .join("") +
        '<div class="tools">' +
        btn("درخواست ثبت‌نام", "register()", "primary") +
        (guest ? "" : invite("public")) +
        "</div>",
    ) +
    panel("برنامه روز", slots(a)) +
    a.talks
      .filter(
        (t) => t.select === "منتخب" && stages.slice(3, 9).includes(t.stage),
      )
      .map((t) => panel(esc(t.name), detail("topic|موضوع;bio|درباره مدرس", t)))
      .join("")
  );
}
function register() {
  form(
    "درخواست ثبت‌نام",
    fields(
      "name|نام و نام خانوادگی*;contact|شماره تماس یا ایمیل*;needs|نیازهای دسترسی و پذیرایی",
      {},
    ) +
      '<label class="choice"><input type=checkbox required>با نگهداری این اطلاعات برای هماهنگی دوره موافقم.</label><p>ثبت درخواست به معنی رزرو قطعی نیست.</p>',
    async (o) => {
      if (!o.name || !o.contact) throw Error("نام و راه تماس لازم است.");
      if (guest) guest.registration = o;
      else e.people.push({ ...o, status: "درخواست" });
      await save("درخواست ثبت‌نام");
    },
    "ثبت درخواست",
  );
}
function visitor() {
  let a = guest;
  if (mode === "staff") {
    app.innerHTML =
      '<div class="visitor">' +
      brand +
      hero(a) +
      panel(
        esc(a.task.name),
        detail(
          "owner|مسئول;due|موعد;note|معیار تحویل;review|نظر بازبین;report|گزارش",
          a.task,
        ) + btn("ارسال برای بازبینی", "reportTask()", "primary"),
      ) +
      "</div>";
    return;
  }
  app.innerHTML =
    '<div class="visitor">' +
    brand +
    (mode === "public"
      ? landing(a)
      : hero(a) +
        (mode === "doctor"
          ? panel(
              "جناب دکتر تقوی، نظر شما چیست؟",
              "<p>" +
                esc(a.issue) +
                " " +
                esc(a.goal) +
                "</p><p>" +
                esc(a.aud) +
                " · " +
                esc(
                  a.pricing ||
                    (+a.price
                      ? money(a.price) + " تومان"
                      : "هزینه در دست بررسی"),
                ) +
                "</p>" +
                a.questions.map(qrow).join(""),
            )
          : panel(
              "استاد گرامی، " + esc(a.talk.name),
              detail(
                "topic|ارائه;deadline|مهلت;feedback|نظر دبیر;rehearsal|تمرین",
                a.talk,
              ) + btn("پاسخ به دعوت و تحویل محتوا", "submitTalk()", "primary"),
            ))) +
    "<footer>" +
    office +
    " · " +
    parentOrg +
    "</footer></div>";
}
function submitTalk() {
  form(
    "پرونده علمی",
    fields(bio, guest.talk) + upload,
    async (o) => {
      Object.assign(guest.talk, o);
      await save("تحویل مدرس", $("#file").files[0]);
    },
    "ارسال به دبیر علمی",
  );
}
function account() {
  if (lab)
    return modal(
      "نسخه آزمایشی",
      '<p>آرشیو به داده‌های اصلی متصل نیست. برای ورود مدیر به برنامه اصلی بروید.</p><a href="../../">برنامه اصلی</a>',
    );
  if (location.protocol === "file:")
    return modal(
      "نسخه آفلاین",
      "<p>این نسخه برای کار شخصی و تست است. ورود و ساخت پیوند از نسخه روی هاست انجام می‌شود.</p>",
    );
  if (mode === "admin")
    return modal(
      "مدیریت آنلاین",
      "<p>با خروج، کلید از حافظه این صفحه پاک می‌شود.</p>" +
        btn("دریافت آخرین تغییرات", "loadOnline(secret)", "primary") +
        btn("خروج", "location.reload()", "danger"),
    );
  form(
    "ورود مدیر",
    "<p>در نسخه محلی اطلاعات فقط در همین مرورگر می‌ماند. برای کار مشترک، کلید خصوصی مدیریت شریف را وارد کنید. اگر فضای سرور خالی باشد، با اولین ذخیره همه برنامه‌های محلی به آن منتقل می‌شوند.</p><label>کلید مدیریت<input type=password name=pass required autocomplete=off></label>",
    (o) => loadOnline(o.pass),
    "ورود به فضای آنلاین",
  );
}
async function share(role, tid) {
  try {
    if (!rev) await save("آغاز کار آنلاین");
    if (!rev) return;
    let r = await request("invite", { role, tid, event: e.id });
    modal(
      "پیوند اختصاصی",
      '<p>هر دارنده این پیوند تا ۳۰ روز دسترسی دارد. فقط برای مخاطب موردنظر بفرستید. لغو از بخش داده و سوابق انجام می‌شود.</p><input readonly dir=ltr value="' +
        esc(location.href.split("#")[0] + "#join=" + r.token) +
        '">' +
        btn("کپی پیوند", "copyLink()", "primary"),
    );
  } catch (x) {
    toast(x.message);
  }
}
async function copyLink() {
  let input = dlg.querySelector("input");
  input.select();
  try {
    await navigator.clipboard.writeText(input.value);
    dlg.querySelector("button.primary").textContent = "کپی شد";
  } catch {
    document.execCommand("copy");
  }
}
async function revoke() {
  if (!confirm("همه پیوندهای این رویداد غیرفعال شوند؟")) return;
  try {
    await request("revoke", { event: e.id });
    toast("لغو شد");
  } catch (x) {
    toast(x.message);
  }
}
function download(blob, name) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function exportData() {
  download(
    new Blob([JSON.stringify({ schema: "sharif-1", event: e }, null, 2)], {
      type: "application/json",
    }),
    "Sharif-event.json",
  );
}
function dataView() {
  return (
    panel(
      "انتقال پرونده",
      '<p>خروجی شامل اطلاعات خصوصی همین رویداد و ارجاع به فایل‌هاست. فایل‌ها جداگانه دریافت می‌شوند. ورود، یک کپی جدید می‌سازد. برای همکاری با دستیار فقط اطلاعات مجاز را به اشتراک بگذارید.</p><div class="tools">' +
        btn("خروجی JSON", "exportData()", "primary") +
        btn("ورود پرونده", "importData()", "link") +
        (mode === "admin" ? btn("لغو پیوندها", "revoke()", "danger") : "") +
        "</div>",
    ) +
    panel(
      "سوابق",
      e.history
        .map((h) => "<p>" + esc(h.why) + " · " + esc(h.at) + "</p>")
        .join("") || "هنوز تغییری ثبت نشده است.",
    )
  );
}
function importData() {
  form(
    "ورود به‌عنوان برنامه جدید",
    '<input type=file name=data accept=".json" required>',
    async (o) => {
      let obj = JSON.parse(await o.data.text()),
        a = obj.event;
      if (
        obj.schema !== "sharif-1" ||
        !a ||
        !a.title ||
        !types.includes(a.type) ||
        !Date.parse(a.day)
      )
        throw Error("پرونده سازگار نیست");
      for (let k of [...Object.keys(schema), "history"])
        if (
          !Array.isArray(a[k]) ||
          a[k].some(
            (x) =>
              !x ||
              typeof x !== "object" ||
              Object.values(x).some((v) => typeof v === "object" && v !== null),
          )
        )
          throw Error("ساختار نادرست");
      for (let x of Object.values(a))
        if (typeof x === "object" && !Array.isArray(x))
          throw Error("ساختار نادرست");
      if (
        a.questions.some((q) => typeof q.opts !== "string") ||
        a.tasks.some(
          (t) =>
            !phases[t.state] ||
            !/^[0-3]$/.test(t.state) ||
            typeof t.due !== "string",
        ) ||
        a.slots.some((s) => typeof s.start !== "string")
      )
        throw Error("داده ناقص");
      if (a.tasks.some((t) => t.id && !/^[0-9-]+$/.test(t.id)))
        throw Error("شناسه کار معتبر نیست");
      a.talks.forEach((t) => {
        delete t.file;
        t.id = uid();
      });
      a.id = uid();
      a.title += " (کپی)";
      index = events.push(a) - 1;
      e = a;
      page = 0;
      await save("ورود از پرونده");
    },
    "ساخت کپی",
  );
}
if (token && !lab) loadOnline(token);
else {
  render();
  try {
    if (!localStorage.getItem(key))
      localStorage.setItem(key, JSON.stringify(events));
  } catch {}
}
window.addEventListener("focus", async () => {
  if (mode === "local" || busy || dlg.open) return;
  try {
    let r = await request("load");
    if (r.rev !== rev && !busy && !dlg.open) {
      rev = r.rev;
      if (guest) guest = r.event;
      else {
        events = r.events;
        e = events[index] || events[0];
      }
      render();
      toast("آخرین تغییرات دریافت شد");
    }
  } catch (x) {
    toast(x.message);
  }
});

function reportTask() {
  form(
    "گزارش انجام کار",
    fields("report|نتیجه و پیوند مستندات*|area", guest.task),
    (o) => {
      guest.task.report = o.report;
      return save("تحویل کار");
    },
    "ارسال به مدیر",
  );
}
