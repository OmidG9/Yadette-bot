const tg = window.Telegram?.WebApp;
const API = '/app/api';

const MONTHS = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
];

const WEEKDAYS = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];

const FEATURE_LABELS = {
  feature_dashboard: 'داشبورد',
  feature_search: 'جستجو',
  feature_calendar: 'تقویم',
  feature_gifts: 'هدیه‌ها',
  feature_ai: 'دستیار هوشمند',
  person_created: 'شخص جدید',
  person_deleted: 'حذف شخص',
  reminder_delivered: 'یادآوری ارسال‌شده',
  reminder_snoozed: 'یادآوری تعویق‌شده',
  gift_wishlist_added: 'ویشلیست جدید',
  gift_recorded: 'هدیه ثبت‌شده',
  gift_budget_set: 'بودجه ثبت‌شده',
  paywall_seen: 'دیدن محدودیت طرح',
  upgrade_clicked: 'کلیک ارتقا',
  payment_succeeded: 'پرداخت موفق',
};

const TIMEZONES = [
  'Asia/Tehran',
  'Asia/Dubai',
  'Asia/Istanbul',
  'Europe/London',
  'Europe/Berlin',
  'America/New_York',
  'America/Los_Angeles',
  'UTC',
];

const ICONS = {
  home: '<svg viewBox="0 0 24 24" fill="none"><path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1v-9.5Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>',
  people:
    '<svg viewBox="0 0 24 24" fill="none"><circle cx="9" cy="8" r="3.2" stroke="currentColor" stroke-width="1.7"/><path d="M3.5 20c.6-3.4 2.7-5.2 5.5-5.2s4.9 1.8 5.5 5.2M15.5 5.3a3 3 0 0 1 0 5.7M16.5 14.9c2.2.4 3.7 1.9 4.2 4.6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
  calendar:
    '<svg viewBox="0 0 24 24" fill="none"><rect x="3.5" y="5.5" width="17" height="15" rx="3" stroke="currentColor" stroke-width="1.7"/><path d="M8 3.5v4M16 3.5v4M3.5 10h17" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
  settings:
    '<svg viewBox="0 0 24 24" fill="none"><path d="M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z" stroke="currentColor" stroke-width="1.7"/><path d="M19.3 13.4c.1-.5.1-1 0-1.5l1.6-1.2-2-3.4-1.9.8c-.4-.3-.9-.5-1.4-.7L15.3 5h-4l-.3 2.1c-.5.2-1 .4-1.4.7l-1.9-.8-2 3.4 1.6 1.2c-.1.5-.1 1 0 1.5L5.7 14.3l2 3.4 1.9-.8c.4.3.9.5 1.4.7l.3 2.1h4l.3-2.1c.5-.2 1-.4 1.4-.7l1.9.8 2-3.4-1.6-1.2Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>',
  shield:
    '<svg viewBox="0 0 24 24" fill="none"><path d="M12 3.5 19 6v5.5c0 4.2-2.7 7.2-7 8.9-4.3-1.7-7-4.7-7-8.9V6l7-2.5Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="m9 12 2 2 4-4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  gift: '<svg viewBox="0 0 24 24" fill="none"><path d="M4 10h16v10H4V10Zm-1-4h18v4H3V6Zm9 0v14M12 6C10.7 3.7 8 3.2 8 5.2 8 6.6 9.6 6 12 6Zm0 0c1.3-2.3 4-2.8 4-.8 0 1.4-1.6.8-4 .8Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>',
  trash:
    '<svg viewBox="0 0 24 24" fill="none"><path d="M5 7h14M10 7V4.8h4V7m-6.5 0 .7 13h7.6l.7-13M10 11v5M14 11v5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  close:
    '<svg viewBox="0 0 24 24" fill="none"><path d="m6 6 12 12M18 6 6 18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  chevron:
    '<svg viewBox="0 0 24 24" fill="none"><path d="m9 6 6 6-6 6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  cake: '<svg viewBox="0 0 24 24" fill="none"><path d="M4 11h16v8H4v-8Zm2-4h12v4H6V7Zm6-3v3m-2-1c0 2 4 2 4 0" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  sparkle:
    '<svg viewBox="0 0 24 24" fill="none"><path d="M12 3.5 13.8 9l5.5 1.8-5.5 1.8L12 18l-1.8-5.4L4.7 10.8 10.2 9 12 3.5Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>',
  pencil:
    '<svg viewBox="0 0 24 24" fill="none"><path d="m5 19 .8-3.8L16.6 4.4a2 2 0 0 1 2.8 0l.2.2a2 2 0 0 1 0 2.8L8.8 18.2 5 19Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>',
  wallet:
    '<svg viewBox="0 0 24 24" fill="none"><rect x="3.5" y="6" width="17" height="13" rx="3" stroke="currentColor" stroke-width="1.6"/><path d="M15 12h4M6 6l9-2.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  refresh:
    '<svg viewBox="0 0 24 24" fill="none"><path d="M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  sun: '<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="4" stroke="currentColor" stroke-width="1.7"/><path d="M12 2.8v2.1M12 19.1v2.1M2.8 12h2.1M19.1 12h2.1M5.5 5.5l1.5 1.5M17 17l1.5 1.5M18.5 5.5 17 7M7 17l-1.5 1.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
  moon: '<svg viewBox="0 0 24 24" fill="none"><path d="M20.2 14.2A8.2 8.2 0 0 1 9.8 3.8a8.4 8.4 0 1 0 10.4 10.4Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>',
};

const PREVIEW = new URLSearchParams(location.search).get('preview');

const samplePersonCard = (name, days, interests, age = 32) => ({
  id: `preview-${name}`,
  name,
  birthMonth: 9,
  birthDay: 12,
  birthYear: 1373,
  notes: 'عاشق قهوه و کتاب؛ کادوی ساده و کاربردی دوست داره.',
  interests,
  reminderDays: [7, 3, 1, 0],
  daysUntil: days,
  age,
  date: '۱۲ آذر ۱۳۷۳',
  occurrence: { jy: 1405, jm: 9, jd: 12 },
});

const samplePeople = () => [
  samplePersonCard('مادر', 0, ['قهوه', 'کتاب', 'گل']),
  samplePersonCard('سارا', 3, ['گیم', 'موسیقی'], 28),
  samplePersonCard('امیر', 6, ['فوتبال', 'سفر'], 31),
  samplePersonCard('نگار', 18, ['نقاشی', 'فیلم'], 26),
  samplePersonCard('پدر', 42, ['کتاب', 'باغبانی'], 58),
];

const sampleHome = () => {
  const items = samplePeople();
  return {
    today: [items[0]],
    thisWeek: [items[1], items[2]],
    later: [items[3], items[4]],
    nextBirthday: items[0],
    thisMonthCount: 3,
    totalPeople: 5,
    jalaliYear: 1405,
    jalaliMonth: 9,
  };
};

const sampleCalendar = () => ({
  year: 1405,
  month: 9,
  monthName: 'آذر',
  monthLength: 30,
  firstWeekday: 1,
  days: [
    { day: 6, names: ['مادر'] },
    { day: 9, names: ['سارا'] },
    { day: 12, names: ['امیر'] },
    { day: 21, names: ['نگار'] },
    { day: 27, names: ['پدر'] },
  ],
  total: 5,
  today: { jy: 1405, jm: 9, jd: 6 },
});

const sampleMe = (admin = false) => ({
  user: {
    firstName: 'سارا',
    lastName: null,
    username: 'sara',
    timezone: 'Asia/Tehran',
    language: 'fa',
    reminderEnabled: true,
    plan: { plan: 'plus', personLimit: null, calendarExport: true, family: null },
  },
  isAdmin: admin,
});

const samplePerson = () => {
  const person = samplePersonCard('مادر', 0, ['قهوه', 'کتاب', 'گل'], 52);
  return {
    person,
    wishlist: [
      { id: 'w1', title: 'کتاب صوتی', price: 450000 },
      { id: 'w2', title: 'ماگ دست‌ساز', price: 280000 },
    ],
    history: [
      { id: 'g1', title: 'ست قهوه', year: 1404, notes: 'خیلی دوست داشت' },
      { id: 'g2', title: 'شال', year: null, notes: null },
    ],
    budget: { min: 500000, max: 2000000 },
    ideas: [
      { title: 'کتاب چاپی', reason: 'برای علاقه به کتاب' },
      { title: 'قهوه تازه', reason: 'برای علاقه به قهوه' },
      { title: 'گلدان سفارشی', reason: 'برای علاقه به گل' },
    ],
  };
};

const sampleAdmin = () => ({
  enabled: true,
  report: {
    generatedAt: new Date().toISOString(),
    users: {
      total: 1248,
      new7d: 86,
      active24h: 143,
      active7d: 512,
      retention: {
        d1: { cohort: 400, retained: 148, rate: 0.37 },
        d7: { cohort: 300, retained: 91, rate: 0.3 },
        d30: { cohort: 180, retained: 32, rate: 0.18 },
      },
    },
    people: { total: 3820, withBirthYear: 2110 },
    reminders: { sent7d: 640, failed7d: 12, deliveryRate: 0.98 },
    gifts: { wishlistItems: 218, recorded: 96, budgets: 74 },
    features: [
      { name: 'feature_dashboard', count: 820 },
      { name: 'feature_gifts', count: 412 },
      { name: 'feature_ai', count: 140 },
      { name: 'feature_calendar', count: 260 },
      { name: 'reminder_delivered', count: 640 },
      { name: 'person_created', count: 188 },
    ],
  },
});

const state = {
  preview: PREVIEW,
  me: null,
  route: 'home',
  home: null,
  people: null,
  calendar: null,
  admin: null,
  person: null,
  personTab: 'info',
  calendarTarget: null,
  form: null,
  loading: false,
  unauthorized: false,
};

function icon(name, cls = 'icon') {
  return `<span class="${cls}" aria-hidden="true">${ICONS[name] || ICONS.sparkle}</span>`;
}

function esc(value) {
  return String(value ?? '').replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char],
  );
}

function fa(n) {
  return Number(n).toLocaleString('fa-IR');
}

function normalizeDigits(value) {
  return String(value ?? '')
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660));
}

function money(n) {
  if (n === null || n === undefined) return '—';
  return `${Number(n).toLocaleString('fa-IR')} تومان`;
}

function percent(rate) {
  if (rate === null || rate === undefined) return '—';
  return `${Math.round(rate * 100).toLocaleString('fa-IR')}٪`;
}

function firstName(user) {
  return user?.firstName || user?.username || 'دوست عزیز';
}

function initial(name) {
  const text = String(name || 'ی').trim();
  return text.charAt(0);
}

function gradient(name) {
  let hash = 0;
  for (const char of String(name || 'یادته')) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  const hue = hash % 360;
  return `linear-gradient(135deg, hsl(${hue} 78% 58%), hsl(${(hue + 55) % 360} 76% 50%))`;
}

function daysLabel(days) {
  if (days === 0) return 'امروز';
  if (days === 1) return 'فردا';
  return `${fa(days)} روز دیگه`;
}

function countdownClass(days) {
  if (days === 0) return 'today';
  if (days <= 7) return 'soon';
  return 'later';
}

function todayLabel() {
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }).format(new Date());
  } catch {
    return 'مرور تولدهای مهم';
  }
}

function currentJalali() {
  try {
    const parts = new Intl.DateTimeFormat('en-US-u-ca-persian', {
      year: 'numeric',
      month: 'numeric',
    }).formatToParts(new Date());
    const year = Number(
      (parts.find((part) => part.type === 'year')?.value || '').replace(/\D/g, ''),
    );
    const month = Number(parts.find((part) => part.type === 'month')?.value || '');
    if (year && month) return { year, month };
  } catch {
    /* fall through */
  }
  const now = new Date();
  return { year: now.getFullYear() - 621, month: now.getMonth() + 1 };
}

function haptic(style = 'light') {
  try {
    tg?.HapticFeedback?.impactOccurred(style);
  } catch {
    /* noop */
  }
}

const THEME_KEY = 'yadette-theme';

function storedTheme() {
  try {
    const value = localStorage.getItem(THEME_KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}

/**
 * Theme priority: the user's explicit choice → Telegram's scheme → dark.
 * The choice lives in localStorage so reopening the Mini App does not flip back.
 */
function applyTheme(theme, persist = false) {
  const next = theme === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', next === 'light' ? '#f6f5fb' : '#080b14');

  const button = document.getElementById('theme-toggle');
  const iconHolder = document.getElementById('theme-toggle-icon');
  if (iconHolder) iconHolder.innerHTML = next === 'light' ? ICONS.moon : ICONS.sun;
  if (button) {
    button.setAttribute(
      'aria-label',
      next === 'light' ? 'تغییر به حالت تیره' : 'تغییر به حالت روشن',
    );
    button.setAttribute('title', next === 'light' ? 'حالت تیره' : 'حالت روشن');
  }

  if (persist) {
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      /* storage can be disabled in a WebView */
    }
  }

  try {
    tg?.setHeaderColor?.(next === 'light' ? '#f6f5fb' : '#070a12');
    tg?.setBackgroundColor?.(next === 'light' ? '#f6f5fb' : '#070a12');
  } catch {
    /* older clients do not implement these */
  }
}

function toggleTheme() {
  const current = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
  applyTheme(current === 'light' ? 'dark' : 'light', true);
  haptic('light');
}

async function api(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    method: options.method || 'GET',
    headers: {
      'content-type': 'application/json',
      'x-telegram-init-data': tg?.initData || '',
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });

  if (response.status === 401) {
    state.unauthorized = true;
    renderGate();
    throw Object.assign(new Error('UNAUTHORIZED'), { code: 'UNAUTHORIZED', status: 401 });
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw Object.assign(new Error(data?.error || 'ERROR'), {
      code: data?.error || 'ERROR',
      status: response.status,
    });
  }
  return data;
}

function errorMessage(error) {
  switch (error?.code) {
    case 'PLAN_LIMIT':
      return 'سقف طرح رایگان پر شده؛ برای افزودن نفر بعدی از تلگرام ارتقا بده.';
    case 'VALIDATION_ERROR':
      return 'اطلاعات کامل یا معتبر نیست.';
    case 'NOT_FOUND':
      return 'پیدا نشد؛ صفحه را دوباره باز کن.';
    case 'UNAUTHORIZED':
      return 'این صفحه باید از داخل تلگرام باز شود.';
    default:
      return 'یه چیزی خراب شد؛ دوباره تلاش کن.';
  }
}

let toastTimer;
function toast(message, isError = false) {
  const element = document.getElementById('toast');
  if (!element) return;
  element.textContent = message;
  element.classList.toggle('error', isError);
  element.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => element.classList.remove('show'), 3200);
}

function renderGate() {
  const view = document.getElementById('view');
  if (!view) return;
  view.innerHTML = `
    <div class="gate">
      <div class="gate-card">
        <div class="brand-mark">${ICONS.cake}</div>
        <h1>یادته</h1>
        <p>این مینیاپ باید از داخل تلگرام و از دکمهٔ کنار چت باز شود.<br />داخل ربات روی «📱 مینیاپ» بزن.</p>
      </div>
    </div>`;
}

function setActiveNav() {
  document.querySelectorAll('[data-route]').forEach((button) => {
    button.classList.toggle('active', button.dataset.route === state.route);
  });
  const adminNav = document.querySelector('.nav-admin');
  if (adminNav) adminNav.hidden = !state.me?.isAdmin;
}

function setupIcons() {
  document.querySelectorAll('[data-icon]').forEach((element) => {
    element.innerHTML = ICONS[element.dataset.icon] || '';
  });
}

function applyMe(me) {
  const label = document.getElementById('avatar-letter');
  if (label) label.textContent = initial(firstName(me.user));
  const today = document.getElementById('today-label');
  if (today) today.textContent = todayLabel();
  const adminNav = document.querySelector('.nav-admin');
  if (adminNav) adminNav.hidden = !me.isAdmin;
}

function bindEvents() {
  document.getElementById('profile-button')?.addEventListener('click', () => go('settings'));
  document.getElementById('theme-toggle')?.addEventListener('click', toggleTheme);

  document.addEventListener('click', (event) => {
    const route = event.target.closest('[data-route]');
    if (route) {
      go(route.dataset.route);
      return;
    }

    const person = event.target.closest('[data-person]');
    if (person) {
      openPerson(person.dataset.person);
      return;
    }

    const day = event.target.closest('[data-cal-day]');
    if (day) {
      showCalendarDay(Number(day.dataset.calDay));
      return;
    }

    const action = event.target.closest('[data-action]');
    if (action) {
      handleAction(action.dataset.action, action);
    }
  });

  document.addEventListener('submit', async (event) => {
    const form = event.target.closest('[data-form]');
    if (!form) return;
    event.preventDefault();
    await submitForm(form);
  });

  document.addEventListener('input', (event) => {
    if (event.target.id === 'people-search') {
      renderPeopleList(event.target.value);
    }
  });

  document.addEventListener('change', (event) => {
    if (event.target.id === 'timezone-select') {
      updateTimezone(event.target.value);
    }
  });

  window.addEventListener('hashchange', () => {
    const next = location.hash.replace(/^#\/?/, '') || 'home';
    if (next !== state.route) {
      closeSheet();
      state.route = next;
      renderRoute();
    }
  });

  tg?.BackButton?.onClick(closeSheet);
}

function go(route) {
  haptic();
  if (route === 'admin' && !state.me?.isAdmin) return;
  if (state.route === route) {
    renderRoute();
    return;
  }
  location.hash = `#/${route}`;
}

async function boot() {
  const themeFromQuery = new URLSearchParams(location.search).get('theme');
  applyTheme(
    themeFromQuery === 'light' || themeFromQuery === 'dark'
      ? themeFromQuery
      : storedTheme() || (tg?.colorScheme === 'light' ? 'light' : 'dark'),
  );
  // Follow the Telegram client when the user has not picked a theme themselves;
  // an explicit choice always wins and is never overwritten by this event.
  try {
    tg?.onEvent?.('themeChanged', () => {
      if (storedTheme()) return;
      applyTheme(tg?.colorScheme === 'light' ? 'light' : 'dark');
    });
  } catch {
    /* older clients do not implement onEvent */
  }
  setupIcons();
  bindEvents();

  if (tg) {
    try {
      tg.ready();
      tg.expand();
      tg.disableVerticalSwipes?.();
      applyTheme(document.documentElement.dataset.theme);
    } catch {
      /* noop */
    }
  }

  if (!tg?.initData && state.preview) {
    document.body.dataset.preview = 'true';
    state.me = sampleMe(state.preview === 'admin');
    applyMe(state.me);
    const label = document.getElementById('today-label');
    if (label) label.textContent = 'پیش‌نمایش طراحی';
    state.route = location.hash.replace(/^#\/?/, '') || 'home';
    if (state.route === 'admin' && !state.me.isAdmin) state.route = 'home';
    await renderRoute();
    return;
  }

  if (!tg?.initData) {
    renderGate();
    return;
  }

  try {
    state.me = await api('/me');
    applyMe(state.me);
  } catch (error) {
    if (!state.unauthorized) toast(errorMessage(error), true);
    return;
  }

  state.route = location.hash.replace(/^#\/?/, '') || 'home';
  if (state.route === 'admin' && !state.me.isAdmin) state.route = 'home';
  await renderRoute();
}

async function renderRoute() {
  if (!state.me) return;
  setActiveNav();
  const view = document.getElementById('view');
  if (!view) return;
  view.innerHTML = skeleton();

  if (state.preview) {
    renderPreview();
    return;
  }

  try {
    if (state.route === 'home') {
      state.home = await api('/home');
      view.innerHTML = homeView(state.home);
    } else if (state.route === 'people') {
      state.people = await api('/people');
      view.innerHTML = peopleView(state.people);
    } else if (state.route === 'calendar') {
      const target = state.calendarTarget || currentJalali();
      state.calendarTarget = target;
      state.calendar = await api(`/calendar?year=${target.year}&month=${target.month}`);
      view.innerHTML = calendarView(state.calendar);
    } else if (state.route === 'admin') {
      if (!state.me.isAdmin) {
        view.innerHTML = notAdminView();
      } else {
        state.admin = await api('/stats');
        view.innerHTML = adminView(state.admin);
      }
    } else if (state.route === 'settings') {
      view.innerHTML = settingsView(state.me);
    } else {
      state.route = 'home';
      state.home = await api('/home');
      view.innerHTML = homeView(state.home);
    }
  } catch (error) {
    view.innerHTML = errorView(error);
  }

  view.style.animation = 'none';
  void view.offsetWidth;
  view.style.animation = '';
}

function renderPreview() {
  const view = document.getElementById('view');
  if (!view) return;
  if (state.route === 'person' || state.route === 'gifts') {
    state.home = sampleHome();
    view.innerHTML = homeView(state.home);
    state.person = samplePerson();
    state.personTab = state.route === 'gifts' ? 'gifts' : 'info';
    renderPersonSheet();
    return;
  }
  if (state.route === 'people') {
    state.people = { items: samplePeople(), total: 5 };
    view.innerHTML = peopleView(state.people);
  } else if (state.route === 'calendar') {
    state.calendar = sampleCalendar();
    state.calendarTarget = { year: 1405, month: 9 };
    view.innerHTML = calendarView(state.calendar);
  } else if (state.route === 'admin') {
    view.innerHTML = adminView(sampleAdmin());
  } else if (state.route === 'settings') {
    view.innerHTML = settingsView(state.me);
  } else {
    state.home = sampleHome();
    view.innerHTML = homeView(state.home);
  }
  view.style.animation = 'none';
  void view.offsetWidth;
  view.style.animation = '';

  if (new URLSearchParams(location.search).has('debug')) {
    requestAnimationFrame(() => {
      const rect = (selector) => {
        const element = document.querySelector(selector);
        if (!element) return null;
        const box = element.getBoundingClientRect();
        return {
          left: Math.round(box.left),
          right: Math.round(box.right),
          width: Math.round(box.width),
        };
      };
      document.title = JSON.stringify({
        innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        bodyWidth: document.body.getBoundingClientRect().width,
        shell: rect('.app-shell'),
        hero: rect('.hero'),
        stat: rect('.stat-card'),
        nav: rect('.bottom-nav'),
      });
    });
  }
}

function skeleton() {
  return `
    <div class="skeleton skeleton-hero"></div>
    <div class="stat-grid">
      <div class="skeleton skeleton-card"></div>
      <div class="skeleton skeleton-card"></div>
      <div class="skeleton skeleton-card"></div>
    </div>
    <div class="skeleton skeleton-card" style="height:120px"></div>`;
}

function errorView(error) {
  return `
    <div class="empty" style="margin-top:30px">
      <div class="emoji">😕</div>
      <h3>بارگذاری انجام نشد</h3>
      <p>${esc(errorMessage(error))}</p>
      <button class="btn btn-primary" data-action="retry">${icon('refresh')} تلاش دوباره</button>
    </div>`;
}

function notAdminView() {
  return `
    <div class="empty" style="margin-top:30px">
      <div class="emoji">🛡️</div>
      <h3>این بخش فقط برای ادمین است</h3>
      <p>آیدی تلگرام تو در ربات با دستور <code>/admin</code> قابل مشاهده است.</p>
      <button class="btn btn-primary" data-route="home">بازگشت به خانه</button>
    </div>`;
}

/* ---------- home ---------- */

function homeView(home) {
  const next = home.nextBirthday;
  const hero = next
    ? `
      <section class="hero">
        <div class="hero-top">
          <span class="hero-badge">${icon('sparkle')} نزدیک‌ترین تولد</span>
          <span>${esc(next.date)}</span>
        </div>
        <div class="hero-main">
          <div class="hero-person">
            <div class="hero-avatar" style="background:${gradient(next.name)}">${esc(initial(next.name))}</div>
            <div style="min-width:0">
              <div class="hero-name">${esc(next.name)}</div>
              <div class="hero-date">${next.age !== null ? `${fa(next.age)} ساله می‌شه` : 'تولدش نزدیکه'}</div>
            </div>
          </div>
          <div class="hero-count">
            <strong>${next.daysUntil === 0 ? '🎉' : fa(next.daysUntil)}</strong>
            <span>${next.daysUntil === 0 ? 'امروز' : 'روز مانده'}</span>
          </div>
        </div>
        <div class="hero-cta">
          <button class="btn btn-primary" data-person="${esc(next.id)}">${icon('gift')} هدیه‌ها</button>
          <button class="btn btn-ghost" data-action="add-person">${icon('plus')} تولد جدید</button>
        </div>
      </section>`
    : `
      <section class="hero hero-empty">
        <span class="hero-badge">${icon('sparkle')} شروع تازه</span>
        <h2>هنوز کسی رو ثبت نکردی</h2>
        <p>اولین تولد مهم زندگی‌ت رو اضافه کن تا هیچ‌وقت از دستش ندی.</p>
        <div class="hero-cta">
          <button class="btn btn-primary" data-action="add-person">${icon('plus')} افزودن اولین نفر</button>
        </div>
      </section>`;

  const weekCount = home.today.length + home.thisWeek.length;

  return `
    ${hero}
    <div class="stat-grid">
      <div class="stat-card"><div class="stat-label">کل افراد</div><div class="stat-value">${fa(home.totalPeople)}</div></div>
      <div class="stat-card"><div class="stat-label">تولد این ماه</div><div class="stat-value">${fa(home.thisMonthCount)}</div></div>
      <div class="stat-card"><div class="stat-label">هفت روز آینده</div><div class="stat-value">${fa(weekCount)}</div></div>
    </div>
    ${bucketSection('امروز', 'red', home.today, 'امروز تولدی نیست')}
    ${bucketSection('این هفته', 'orange', home.thisWeek, 'این هفته تولدی نداریم')}
    ${bucketSection('بعداً', 'green', home.later, 'تولد دیگه‌ای در پیش نیست')}
    <button class="fab" type="button" data-action="add-person" aria-label="افزودن شخص">${ICONS.plus}</button>`;
}

function bucketSection(title, color, items, emptyText) {
  return `
    <section class="section">
      <div class="section-head">
        <h2 class="section-title"><i class="dot ${color}"></i>${title}</h2>
        <span class="section-count">${fa(items.length)} نفر</span>
      </div>
      ${
        items.length === 0
          ? `<div class="empty" style="padding:18px"><p style="margin:0">${emptyText}</p></div>`
          : `<div class="stack">${items.map(personCard).join('')}</div>`
      }
    </section>`;
}

function personCard(item) {
  const interests = (item.interests || [])
    .slice(0, 3)
    .map((interest) => `<span class="chip">${esc(interest)}</span>`)
    .join('');
  return `
    <button class="person-card" type="button" data-person="${esc(item.id)}">
      <span class="avatar-sm" style="background:${gradient(item.name)}">${esc(initial(item.name))}</span>
      <span class="person-meta">
        <span class="person-name">${esc(item.name)}</span>
        <span class="person-sub">${esc(item.date)}${item.age !== null ? ` · ${fa(item.age)} سال` : ''}</span>
        ${interests ? `<span class="interests">${interests}</span>` : ''}
      </span>
      <span class="countdown ${countdownClass(item.daysUntil)}">${daysLabel(item.daysUntil)}</span>
    </button>`;
}

/* ---------- people ---------- */

function peopleView(people) {
  return `
    <div class="page-head">
      <div>
        <h1 class="page-title">افراد</h1>
        <p class="page-sub">${fa(people.total)} نفر توی یادته</p>
      </div>
      <button class="btn btn-primary btn-sm" data-action="add-person">${icon('plus')} جدید</button>
    </div>
    <div class="field" style="margin-bottom:16px">
      <input id="people-search" class="input" placeholder="جستجو در اسم، علاقه یا یادداشت..." autocomplete="off" />
    </div>
    <div id="people-list">${peopleList(people.items)}</div>
    <button class="fab" type="button" data-action="add-person" aria-label="افزودن شخص">${ICONS.plus}</button>`;
}

function peopleList(items) {
  if (!items.length) {
    return `
      <div class="empty">
        <div class="emoji">👥</div>
        <h3>هنوز کسی ثبت نشده</h3>
        <p>اولین نفر رو اضافه کن.</p>
        <button class="btn btn-primary" data-action="add-person">${icon('plus')} افزودن شخص</button>
      </div>`;
  }
  return `<div class="stack">${items.map(personCard).join('')}</div>`;
}

function renderPeopleList(query) {
  const container = document.getElementById('people-list');
  if (!container || !state.people) return;
  const needle = String(query || '')
    .trim()
    .toLowerCase();
  const items = state.people.items.filter((item) => {
    if (!needle) return true;
    return [item.name, ...(item.interests || []), item.notes || '']
      .join(' ')
      .toLowerCase()
      .includes(needle);
  });
  container.innerHTML = items.length
    ? `<div class="stack">${items.map(personCard).join('')}</div>`
    : `<div class="empty"><div class="emoji">🔎</div><h3>چیزی پیدا نشد</h3><p>یه چیز دیگه امتحان کن.</p></div>`;
}

/* ---------- calendar ---------- */

function calendarView(calendar) {
  const byDay = new Map((calendar.days || []).map((day) => [day.day, day.names]));
  const cells = [];
  for (let i = 0; i < calendar.firstWeekday; i += 1) cells.push('<div class="day muted"></div>');
  for (let day = 1; day <= calendar.monthLength; day += 1) {
    const names = byDay.get(day) || [];
    const isToday =
      calendar.today?.jy === calendar.year &&
      calendar.today?.jm === calendar.month &&
      calendar.today?.jd === day;
    cells.push(`
      <button class="day ${names.length ? 'has' : ''} ${isToday ? 'today' : ''}" type="button"
        ${names.length ? `data-cal-day="${day}"` : ''}>
        <span>${fa(day)}</span>
        ${names.length ? '<i class="dot"></i>' : ''}
      </button>`);
  }

  const list = (calendar.days || [])
    .map(
      (day) => `
        <button class="person-card" type="button" data-cal-day="${day.day}">
          <span class="avatar-sm" style="background:linear-gradient(135deg,#8b5cf6,#ec4899)">${fa(day.day)}</span>
          <span class="person-meta">
            <span class="person-name">${fa(day.day)} ${esc(calendar.monthName)}</span>
            <span class="person-sub">${day.names.map(esc).join('، ')}</span>
          </span>
          ${icon('chevron', 'icon')}
        </button>`,
    )
    .join('');

  return `
    <div class="page-head">
      <div><h1 class="page-title">تقویم</h1><p class="page-sub">تولدهای ماه را ببین</p></div>
      <div class="cal-nav">
        <button class="icon-btn" data-action="cal-next" aria-label="ماه بعد">${icon('chevron')}</button>
        <button class="icon-btn" data-action="cal-prev" aria-label="ماه قبل">${icon('chevron', 'icon flip')}</button>
      </div>
    </div>
    <div class="cal-head">
      <div class="cal-title">${esc(calendar.monthName)} <span>${fa(calendar.year)}</span></div>
      <span class="chip accent">${fa(calendar.total)} تولد</span>
    </div>
    <div class="calendar">
      <div class="weekdays">${WEEKDAYS.map((day) => `<span>${day}</span>`).join('')}</div>
      <div class="days">${cells.join('')}</div>
    </div>
    <section class="section">
      <div class="section-head"><h2 class="section-title"><i class="dot"></i>تولدهای این ماه</h2></div>
      ${list ? `<div class="stack">${list}</div>` : `<div class="empty"><div class="emoji">🌙</div><h3>این ماه تولدی نیست</h3><p>ماه دیگری را ببین.</p></div>`}
    </section>`;
}

function showCalendarDay(day) {
  if (!state.calendar) return;
  const entry = (state.calendar.days || []).find((item) => item.day === day);
  if (!entry) return;
  openSheet(`
    <div class="sheet-grip"></div>
    <button class="sheet-close" data-action="close-sheet" aria-label="بستن">${icon('close')}</button>
    <div class="page-head" style="margin-top:10px">
      <div><h2 class="page-title" style="font-size:1.2rem">${fa(day)} ${esc(state.calendar.monthName)}</h2><p class="page-sub">${fa(entry.names.length)} تولد</p></div>
    </div>
    <div class="stack">${entry.names
      .map(
        (name) => `
        <div class="person-card" style="cursor:default">
          <span class="avatar-sm" style="background:${gradient(name)}">${esc(initial(name))}</span>
          <span class="person-meta"><span class="person-name">${esc(name)}</span><span class="person-sub">تولد ${esc(state.calendar.monthName)}</span></span>
          <span class="countdown">🎂</span>
        </div>`,
      )
      .join('')}</div>`);
}

/* ---------- admin ---------- */

function adminView(payload) {
  if (!payload.enabled || !payload.report) {
    return `
      <div class="page-head"><div><h1 class="page-title">مدیریت</h1><p class="page-sub">آنالیتیکس خاموش است</p></div></div>
      <div class="empty"><div class="emoji">📊</div><h3>ANALYTICS_ENABLED=false</h3><p>برای دیدن گزارش، آنالیتیکس را روشن کن.</p></div>`;
  }

  const report = payload.report;
  const featureMax = Math.max(1, ...(report.features || []).map((feature) => feature.count));
  const features = (report.features || [])
    .map((feature) => {
      const label = FEATURE_LABELS[feature.name] || feature.name;
      return `
        <div class="bar-row">
          <span>${esc(label)}</span>
          <span class="bar-track"><i class="bar-fill" style="width:${Math.max(4, (feature.count / featureMax) * 100)}%"></i></span>
          <b>${fa(feature.count)}</b>
        </div>`;
    })
    .join('');

  return `
    <section class="admin-hero">
      <div class="eyebrow">🛡️ ADMIN CONSOLE</div>
      <h2>مرکز فرمان یادته</h2>
      <p>یک نگاه سریع به رشد، نگهداشت و سلامت یادآوری‌ها.</p>
      <div class="admin-grid">
        <div class="admin-card"><small>کل کاربران</small><b>${fa(report.users.total)}</b></div>
        <div class="admin-card"><small>فعال ۲۴ ساعت</small><b>${fa(report.users.active24h)}</b></div>
        <div class="admin-card"><small>عضو جدید ۷ روز</small><b>${fa(report.users.new7d)}</b></div>
        <div class="admin-card"><small>نرخ ارسال یادآوری</small><b>${percent(report.reminders.deliveryRate)}</b></div>
      </div>
    </section>

    <section class="section">
      <div class="section-head"><h2 class="section-title"><i class="dot green"></i>نگهداشت</h2></div>
      <div class="retention">
        ${ringCard('D1', report.users.retention.d1)}
        ${ringCard('D7', report.users.retention.d7)}
        ${ringCard('D30', report.users.retention.d30)}
      </div>
    </section>

    <section class="section">
      <div class="section-head"><h2 class="section-title"><i class="dot"></i>استفاده ۳۰ روز</h2></div>
      ${features ? `<div class="list-card bars">${features}</div>` : '<div class="empty"><p>هنوز رویدادی ثبت نشده.</p></div>'}
    </section>

    <section class="section">
      <div class="section-head"><h2 class="section-title"><i class="dot orange"></i>محصول</h2></div>
      <div class="admin-grid">
        <div class="admin-card"><small>افراد ثبت‌شده</small><b>${fa(report.people.total)}</b></div>
        <div class="admin-card"><small>با سال تولد</small><b>${fa(report.people.withBirthYear)}</b></div>
        <div class="admin-card"><small>ویشلیست</small><b>${fa(report.gifts.wishlistItems)}</b></div>
        <div class="admin-card"><small>هدیه ثبت‌شده</small><b>${fa(report.gifts.recorded)}</b></div>
      </div>
    </section>`;
}

function ringCard(label, metric) {
  const value =
    metric?.rate === null || metric?.rate === undefined ? 0 : Math.round(metric.rate * 100);
  return `
    <div class="ring-card">
      <div class="ring" style="--p:${value}"><span>${percent(metric?.rate)}</span></div>
      <b>${label}</b>
    </div>`;
}

/* ---------- settings ---------- */

function settingsView(me) {
  const user = me.user;
  const plan = user.plan?.plan || 'free';
  const planLabel = plan === 'plus' ? 'Plus' : plan === 'family' ? 'خانواده' : 'رایگان';
  const timezones = [...new Set([user.timezone, ...TIMEZONES])];

  return `
    <div class="page-head"><div><h1 class="page-title">تنظیمات</h1><p class="page-sub">حساب، یادآوری و طرح</p></div></div>

    <div class="profile-card">
      <div class="avatar-lg">${esc(initial(firstName(user)))}</div>
      <div style="min-width:0">
        <h2>${esc(firstName(user))}</h2>
        <p>${user.username ? `@${esc(user.username)}` : 'حساب تلگرام'}</p>
        <span class="plan-badge ${plan}">${planLabel}</span>
      </div>
    </div>

    <section class="section">
      <div class="section-head"><h2 class="section-title"><i class="dot orange"></i>یادآوری</h2></div>
      <div class="setting-row">
        <span class="grow"><b>یادآوری تلگرام</b><span>۷ / ۳ / ۱ روز قبل و روز تولد</span></span>
        <button class="switch ${user.reminderEnabled ? 'on' : ''}" data-action="toggle-reminders" aria-label="روشن یا خاموش کردن یادآوری"></button>
      </div>
      <div class="setting-row">
        <span class="grow"><b>منطقه زمانی</b><span>«امروز» بر اساس همین حساب می‌شود</span></span>
        <select id="timezone-select" class="select" style="width:auto;min-height:38px;padding:4px 10px">
          ${timezones.map((zone) => `<option value="${zone}" ${zone === user.timezone ? 'selected' : ''}>${zone}</option>`).join('')}
        </select>
      </div>
    </section>

    ${
      me.isAdmin
        ? `<section class="section">
            <div class="section-head"><h2 class="section-title"><i class="dot green"></i>مدیریت</h2></div>
            <button class="setting-row" style="width:100%;text-align:right" data-route="admin">
              <span style="color:var(--green)">${icon('shield')}</span>
              <span class="grow"><b>مرکز فرمان</b><span>کاربران، نگهداشت و استفاده</span></span>
              ${icon('chevron')}
            </button>
          </section>`
        : ''
    }

    <section class="section">
      <div class="section-head"><h2 class="section-title"><i class="dot"></i>درباره</h2></div>
      <div class="list-card">
        <div class="row"><span class="muted">نسخه</span><b>۰.۲.۰</b></div>
        <div class="row mt-8"><span class="muted">دستیار</span><b>یادته 🎂</b></div>
      </div>
      <button class="btn btn-ghost btn-wide mt-16" data-action="close-app">بستن مینی‌اپ</button>
    </section>`;
}

async function updateTimezone(timezone) {
  if (state.preview) {
    state.me.user.timezone = timezone;
    toast('منطقه زمانی (پیش‌نمایش)');
    return;
  }
  try {
    const result = await api('/settings', { method: 'PATCH', body: { timezone } });
    state.me.user = { ...state.me.user, ...result.settings };
    toast('منطقه زمانی ذخیره شد');
    haptic('medium');
  } catch (error) {
    toast(errorMessage(error), true);
  }
}

async function toggleReminders() {
  if (!state.me) return;
  if (state.preview) {
    state.me.user.reminderEnabled = !state.me.user.reminderEnabled;
    await renderRoute();
    toast('حالت پیش‌نمایش');
    return;
  }
  try {
    const result = await api('/settings', {
      method: 'PATCH',
      body: { reminderEnabled: !state.me.user.reminderEnabled },
    });
    state.me.user = { ...state.me.user, ...result.settings };
    toast(result.settings.reminderEnabled ? 'یادآوری روشن شد' : 'یادآوری خاموش شد');
    haptic('medium');
    await renderRoute();
  } catch (error) {
    toast(errorMessage(error), true);
  }
}

/* ---------- person sheet ---------- */

function openSheet(content) {
  const root = document.getElementById('sheet-root');
  if (!root) return;
  root.innerHTML = `<div class="sheet-backdrop" data-action="close-sheet"></div><section class="sheet">${content}</section>`;
  try {
    tg?.BackButton?.show();
  } catch {
    /* noop */
  }
}

function closeSheet() {
  const root = document.getElementById('sheet-root');
  if (root) root.innerHTML = '';
  state.person = null;
  try {
    tg?.BackButton?.hide();
  } catch {
    /* noop */
  }
}

async function openPerson(personId) {
  haptic();
  if (state.preview) {
    state.person = samplePerson();
    state.personTab = 'info';
    renderPersonSheet();
    return;
  }
  openSheet(
    `<div class="sheet-grip"></div><div class="skeleton skeleton-card" style="height:80px"></div><div class="skeleton skeleton-card mt-16"></div>`,
  );
  try {
    state.person = await api(`/people/${personId}`);
    state.personTab = 'info';
    renderPersonSheet();
  } catch (error) {
    closeSheet();
    toast(errorMessage(error), true);
  }
}

function renderPersonSheet() {
  const person = state.person;
  if (!person) return;
  const info = person.person;

  const infoTab = `
    <div class="stack">
      <div class="list-card">
        <div class="row"><span class="list-label">تولد</span><span class="chip accent">${daysLabel(info.daysUntil)}</span></div>
        <div class="list-value">${esc(info.date)}</div>
        ${info.age !== null ? `<div class="list-label mt-8">${fa(info.age)} سالشه</div>` : ''}
      </div>
      ${
        info.notes
          ? `<div class="list-card"><div class="list-label">یادداشت</div><div class="list-value" style="font-weight:500;line-height:1.9">${esc(info.notes)}</div></div>`
          : ''
      }
      ${
        info.interests?.length
          ? `<div class="list-card"><div class="list-label">علایق</div><div class="interests">${info.interests.map((interest) => `<span class="chip accent">${esc(interest)}</span>`).join('')}</div></div>`
          : ''
      }
      ${
        info.reminderDays?.length
          ? `<div class="list-card"><div class="list-label">یادآوری‌ها</div><div class="interests">${info.reminderDays.map((day) => `<span class="chip">${day === 0 ? 'روز تولد' : `${fa(day)} روز قبل`}</span>`).join('')}</div></div>`
          : ''
      }
      <button class="btn btn-danger btn-wide" data-action="delete-person">${icon('trash')} حذف این شخص</button>
    </div>`;

  const giftTab = `
    <div class="gift-kpis">
      <div class="gift-kpi"><b>${fa((person.wishlist || []).length)}</b><span>ویشلیست</span></div>
      <div class="gift-kpi"><b>${fa((person.history || []).length)}</b><span>هدیه</span></div>
      <div class="gift-kpi"><b>${person.budget ? (person.budget.max !== null ? money(person.budget.max) : money(person.budget.min)) : '—'}</b><span>بودجه</span></div>
    </div>

    <div class="list-card row">
      <span><div class="list-label">بودجه</div><div class="list-value">${budgetText(person.budget)}</div></span>
      <button class="icon-btn" data-action="edit-budget" aria-label="ویرایش بودجه">${icon('wallet')}</button>
    </div>

    <section class="section">
      <div class="section-head"><h2 class="section-title"><i class="dot"></i>ایده‌ها</h2></div>
      <div class="stack">
        ${(person.ideas || []).map((idea) => `<div class="idea"><b>${esc(idea.title)}</b><span>${esc(idea.reason)}</span></div>`).join('')}
      </div>
    </section>

    <section class="section">
      <div class="section-head">
        <h2 class="section-title"><i class="dot orange"></i>ویشلیست</h2>
        <button class="btn btn-sm btn-primary" data-action="add-wishlist">${icon('plus')} افزودن</button>
      </div>
      ${
        (person.wishlist || []).length
          ? `<div class="stack">${person.wishlist
              .map(
                (item) => `
              <div class="wish-row">
                <span class="grow"><span class="wish-title">${esc(item.title)}</span>${item.price !== null ? `<span class="wish-price">${money(item.price)}</span>` : ''}</span>
                <button class="icon-btn" data-action="delete-wishlist" data-id="${esc(item.id)}" aria-label="حذف ${esc(item.title)} از ویشلیست">${icon('trash')}</button>
              </div>`,
              )
              .join('')}</div>`
          : '<div class="empty" style="padding:16px"><p style="margin:0">هنوز چیزی اضافه نشده.</p></div>'
      }
    </section>

    <section class="section">
      <div class="section-head">
        <h2 class="section-title"><i class="dot green"></i>تاریخچه هدیه</h2>
        <button class="btn btn-sm btn-primary" data-action="add-gift">${icon('gift')} ثبت</button>
      </div>
      ${
        (person.history || []).length
          ? `<div class="stack">${person.history
              .map(
                (gift) => `
              <div class="list-card">
                <div class="row"><b>${esc(gift.title)}</b><span class="chip">${gift.year !== null ? fa(gift.year) : '—'}</span></div>
                ${gift.notes ? `<div class="muted" style="font-size:0.72rem;margin-top:4px">${esc(gift.notes)}</div>` : ''}
              </div>`,
              )
              .join('')}</div>`
          : '<div class="empty" style="padding:16px"><p style="margin:0">هنوز هدیه‌ای ثبت نشده.</p></div>'
      }
    </section>`;

  openSheet(`
    <div class="sheet-grip"></div>
    <button class="sheet-close" data-action="close-sheet" aria-label="بستن">${icon('close')}</button>
    <div class="sheet-header">
      <div class="avatar-lg" style="background:${gradient(info.name)}">${esc(initial(info.name))}</div>
      <div style="min-width:0">
        <div class="sheet-name">${esc(info.name)}</div>
        <div class="sheet-meta">${esc(info.date)} · ${daysLabel(info.daysUntil)}</div>
      </div>
    </div>
    <div class="tabs">
      <button class="tab ${state.personTab === 'info' ? 'active' : ''}" data-action="person-tab" data-tab="info">تولد و علایق</button>
      <button class="tab ${state.personTab === 'gifts' ? 'active' : ''}" data-action="person-tab" data-tab="gifts">هدیه‌ها</button>
    </div>
    ${state.personTab === 'gifts' ? giftTab : infoTab}
  `);
}

function budgetText(budget) {
  if (!budget || (budget.min === null && budget.max === null)) return 'تعیین نشده';
  if (budget.min !== null && budget.max !== null)
    return `${money(budget.min)} تا ${money(budget.max)}`;
  if (budget.min !== null) return `از ${money(budget.min)}`;
  return `تا ${money(budget.max)}`;
}

/* ---------- forms ---------- */

function openForm(kind, title, fields, submitLabel) {
  state.form = { kind };
  openSheet(`
    <div class="sheet-grip"></div>
    <button class="sheet-close" data-action="close-sheet" aria-label="بستن">${icon('close')}</button>
    <div class="page-head" style="margin-top:8px"><div><h2 class="page-title" style="font-size:1.25rem">${esc(title)}</h2></div></div>
    <form data-form="${kind}">
      ${fields}
      <div class="form-actions">
        <button class="btn btn-primary" type="submit">${esc(submitLabel)}</button>
        <button class="btn btn-ghost" type="button" data-action="close-sheet">انصراف</button>
      </div>
    </form>`);
}

function addPersonForm() {
  const months = MONTHS.map(
    (month, index) => `<option value="${index + 1}">${month}</option>`,
  ).join('');
  openForm(
    'person',
    'افزودن تولد جدید',
    `
      <div class="field"><label>اسم</label><input class="input" name="name" required maxlength="60" placeholder="مثلاً مادر" /></div>
      <div class="form-grid">
        <div class="field"><label>ماه تولد</label><select class="select" name="birthMonth">${months}</select></div>
        <div class="field"><label>روز</label><input class="input" name="birthDay" type="number" min="1" max="31" value="1" required /></div>
      </div>
      <div class="field"><label>سال تولد (اختیاری)</label><input class="input" name="birthYear" type="number" min="1200" max="1600" placeholder="مثلاً ۱۳۸۰" /></div>
      <div class="field"><label>علایق (با کاما جدا کن)</label><input class="input" name="interests" placeholder="گیم، قهوه، سفر" /></div>
      <div class="field"><label>یادداشت (اختیاری)</label><textarea class="textarea" name="notes" maxlength="1000"></textarea></div>`,
    'ثبت تولد',
  );
}

function addWishlistForm() {
  openForm(
    'wishlist',
    'افزودن به ویشلیست',
    `
      <div class="field"><label>چی می‌خواد؟</label><input class="input" name="title" required maxlength="100" placeholder="کتاب، هدفون..." /></div>
      <div class="field"><label>قیمت تقریبی (تومان، اختیاری)</label><input class="input" name="price" type="number" min="0" max="1000000000" /></div>`,
    'افزودن',
  );
}

function addGiftForm() {
  openForm(
    'gift',
    'ثبت هدیه',
    `
      <div class="field"><label>چه هدیه‌ای دادی؟</label><input class="input" name="title" required maxlength="100" placeholder="کتاب" /></div>
      <div class="field"><label>سال (اختیاری)</label><input class="input" name="year" type="number" min="1200" max="1600" placeholder="۱۴۰۴" /></div>
      <div class="field"><label>یادداشت (اختیاری)</label><textarea class="textarea" name="notes" maxlength="300" placeholder="دوست داشت..."></textarea></div>`,
    'ثبت هدیه',
  );
}

function editBudgetForm() {
  const budget = state.person?.budget;
  openForm(
    'budget',
    'بودجه هدیه',
    `
      <div class="form-grid">
        <div class="field"><label>حداقل (تومان)</label><input class="input" name="min" type="number" min="0" max="1000000000" value="${budget?.min ?? ''}" /></div>
        <div class="field"><label>حداکثر (تومان)</label><input class="input" name="max" type="number" min="0" max="1000000000" value="${budget?.max ?? ''}" /></div>
      </div>
      <p class="muted" style="font-size:0.7rem">خالی بگذاری، بودجه پاک می‌شود.</p>`,
    'ذخیره بودجه',
  );
}

function formNumber(form, name) {
  const value = new FormData(form).get(name);
  if (value === null) return null;
  const normalized = normalizeDigits(value).replace(/[٬,\s]/g, '');
  if (!normalized) return null;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

function formText(form, name) {
  const value = new FormData(form).get(name);
  return value === null ? '' : String(value).trim();
}

async function submitForm(form) {
  if (state.preview) {
    toast('این فرم در حالت پیش‌نمایش ذخیره نمی‌شود');
    return;
  }
  const kind = form.dataset.form;
  const personId = state.person?.person?.id;
  const submit = form.querySelector('button[type="submit"]');
  if (submit) submit.disabled = true;

  try {
    if (kind === 'person') {
      const result = await api('/people', {
        method: 'POST',
        body: {
          name: formText(form, 'name'),
          birthMonth: formNumber(form, 'birthMonth'),
          birthDay: formNumber(form, 'birthDay'),
          birthYear: formNumber(form, 'birthYear'),
          interests: formText(form, 'interests')
            .split(/[,،]/)
            .map((interest) => interest.trim())
            .filter(Boolean),
          notes: formText(form, 'notes'),
        },
      });
      closeSheet();
      toast('تولد اضافه شد 🎉');
      haptic('heavy');
      state.home = null;
      state.people = null;
      await renderRoute();
      await openPerson(result.person.id);
      return;
    }

    if (!personId) throw Object.assign(new Error('NO_PERSON'), { code: 'VALIDATION_ERROR' });

    if (kind === 'wishlist') {
      await api(`/people/${personId}/wishlist`, {
        method: 'POST',
        body: { title: formText(form, 'title'), price: formNumber(form, 'price') },
      });
      toast('به ویشلیست اضافه شد');
    } else if (kind === 'gift') {
      await api(`/people/${personId}/gifts`, {
        method: 'POST',
        body: {
          title: formText(form, 'title'),
          year: formNumber(form, 'year'),
          notes: formText(form, 'notes'),
        },
      });
      toast('هدیه ثبت شد');
    } else if (kind === 'budget') {
      await api(`/people/${personId}/budget`, {
        method: 'PUT',
        body: { min: formNumber(form, 'min'), max: formNumber(form, 'max') },
      });
      toast('بودجه ذخیره شد');
    }

    state.person = await api(`/people/${personId}`);
    state.personTab = 'gifts';
    renderPersonSheet();
    haptic('medium');
  } catch (error) {
    toast(errorMessage(error), true);
    if (submit) submit.disabled = false;
  }
}

async function deletePerson() {
  if (state.preview) {
    closeSheet();
    toast('در حالت پیش‌نمایش چیزی حذف نمی‌شود');
    return;
  }
  const person = state.person?.person;
  if (!person) return;
  const confirmed = tg?.showConfirm
    ? await new Promise((resolve) => tg.showConfirm(`«${person.name}» حذف شود؟`, resolve))
    : window.confirm(`«${person.name}» حذف شود؟`);
  if (!confirmed) return;

  try {
    await api(`/people/${person.id}`, { method: 'DELETE' });
    closeSheet();
    toast('حذف شد');
    haptic('heavy');
    state.home = null;
    state.people = null;
    await renderRoute();
  } catch (error) {
    toast(errorMessage(error), true);
  }
}

async function deleteWishlist(itemId) {
  if (state.preview) {
    toast('در حالت پیش‌نمایش چیزی حذف نمی‌شود');
    return;
  }
  const personId = state.person?.person?.id;
  if (!personId) return;
  try {
    await api(`/people/${personId}/wishlist/${itemId}`, { method: 'DELETE' });
    state.person = await api(`/people/${personId}`);
    state.personTab = 'gifts';
    renderPersonSheet();
    toast('از ویشلیست حذف شد');
  } catch (error) {
    toast(errorMessage(error), true);
  }
}

/* ---------- actions ---------- */

async function handleAction(action, element) {
  if (action === 'close-sheet') {
    closeSheet();
    return;
  }
  if (action === 'close-app') {
    tg?.close?.();
    return;
  }
  if (action === 'retry') {
    await renderRoute();
    return;
  }
  if (action === 'add-person') {
    haptic();
    addPersonForm();
    return;
  }
  if (action === 'toggle-reminders') {
    await toggleReminders();
    return;
  }
  if (action === 'person-tab') {
    state.personTab = element.dataset.tab === 'gifts' ? 'gifts' : 'info';
    renderPersonSheet();
    return;
  }
  if (action === 'add-wishlist') {
    addWishlistForm();
    return;
  }
  if (action === 'add-gift') {
    addGiftForm();
    return;
  }
  if (action === 'edit-budget') {
    editBudgetForm();
    return;
  }
  if (action === 'delete-person') {
    await deletePerson();
    return;
  }
  if (action === 'delete-wishlist') {
    await deleteWishlist(element.dataset.id);
    return;
  }
  if (action === 'cal-prev' || action === 'cal-next') {
    const target = state.calendarTarget || currentJalali();
    const delta = action === 'cal-next' ? 1 : -1;
    const index = target.year * 12 + (target.month - 1) + delta;
    state.calendarTarget = { year: Math.floor(index / 12), month: (index % 12) + 1 };
    haptic();
    await renderRoute();
    return;
  }
  if (action === 'close-sheet') {
    closeSheet();
  }
}

boot();
