/**
 * Persian strings (the only locale in the MVP).
 *
 * This is the single place for user-facing copy; business logic contains no
 * hard-coded text. Adding `en.ts` later means adding a locale file plus one
 * entry in `index.ts` — no logic changes.
 *
 * `{{name}}` placeholders are replaced by `t(key, lang, params)`.
 *
 * Voice: friendly and casual ("تو" form), short sentences, no corporate speak.
 * Every screen answers three questions: what is this, what do I do now, and how
 * do I get out of here.
 */
export const fa = {
  common: {
    cancel: '❌ لغو',
    confirm: '✅ تأیید',
    none: 'هیچ‌کدوم',
  },
  buttons: {
    editName: '✏️ اسم',
    editBirthday: '🎂 تاریخ تولد',
    editInterests: '❤️ علایق',
    editNotes: '📝 یادداشت',
    editReminders: '⏰ یادآوری',
    gifts: '🎁 هدیه‌ها',
    ai: '🤖 دستیار هوشمند',
    checklist: '🎂 چک‌لیست تولد',
    dates: '📅 تاریخ‌های مهم',
    history: '📖 تاریخچه',
    delete: '🗑 حذف',
    back: '🔙 بازگشت',
    home: '🏠 منوی اصلی',
    close: '✖️ بستن',
  },
  /** Shown in the Telegram command menu, so they stay short. */
  commands: {
    start: 'شروع',
    about: 'دربارهٔ بات',
    help: 'راهنما',
    cancel: 'لغو عملیات',
    health: 'وضعیت بات',
    plans: 'طرح‌ها و اشتراک',
    stats: 'آمار (ادمین)',
    payments: 'پرداخت‌های دستی (ادمین)',
    admin: 'بررسی دسترسی ادمین',
    app: 'مینی‌اپ یادته',
    group: 'تولدهای گروه',
    pool: 'استخر هدیهٔ گروه',
  },
  /** The single hint that tells a user how to leave any step. */
  hint: {
    cancel: '🚪 هر وقت خواستی این مرحله رو ول کنی، «❌ لغو» رو بزن.',
    skip: '⏭ اگه چیزی نداری، «⏭ بعدی» رو بزن یا همین‌جا «-» رو بفرست.',
    keyboard: '⌨️ می‌تونی از دکمه‌های پایین صفحه هم استفاده کنی.',
  },
  /** Navigation inside a multi-step flow. */
  nav: {
    back: '⏮ قبلی',
    next: '⏭ بعدی',
  },
  errors: {
    generic: '❌ یه مشکلی پیش اومد. دوباره تلاش کن.',
    notFound: '🔍 پیدا نشد.',
    forbidden: '🚫 به این مورد دسترسی نداری.',
    invalidInput: '❌ این درست نیست. یه بار دیگه بفرست.',
    planLimit:
      '🎁 به سقف طرح رایگان رسیدی. برای اضافه کردن نفر بعدی، از «⚙️ تنظیمات → 💎 اشتراک» ارتقا بده.',
  },
  flow: {
    cancelWord: 'لغو',
    busy: '🧭 این مرحله هنوز بازه 🙂 برای برگشت به منو «❌ لغو» رو بزن.',
    notActive: '⌛ این مرحله تموم شده. دوباره از منو شروع کن 🙂',
    cancelled: '❌ لغو شد. هر وقت خواستی از منو ادامه بده 🙂',
  },
  user: {
    /** Fallback when Telegram gives neither a first name nor a username. */
    dear: 'دوست عزیز',
  },

  menu: {
    title: '🎂 یادته',
    upcoming: '🎂 تولدها',
    addPerson: '➕ افزودن شخص',
    settings: '⚙️ تنظیمات',
    home: '🏠 منوی اصلی',
    help: 'ℹ️ راهنما',
    about: '📖 درباره‌ی یادته',
    /** Phase 1 sections. */
    dashboard: '🏠 خانه',
    search: '🔎 جستجو',
    calendar: '📅 تقویم',
    app: '📱 باز کردن مینی‌اپ',
  },
  start: {
    /** First contact: what it does, what it stores, one obvious next step. */
    newUser: [
      '🎂 <b>سلام! من «یادته» هستم.</b>',
      '',
      'کارم ساده‌ست: تولد آدم‌های مهم زندگیت رو نگه می‌دارم و به‌موقع یادت میارم — ۷ روز قبل، ۳ روز قبل، ۱ روز قبل و روز خود تولد.',
      '',
      '<b>چی ثبت می‌کنی؟</b>',
      '• اسم و تولد (شمسی)',
      '• علایق و یادداشتی که کمکت می‌کنه یادت بمونه',
      '',
      '🔒 همه‌چیز توی دیتابیس خودمه و فقط تو می‌بینیش.',
      'هر وقت خواستی، از «⚙️ تنظیمات» می‌تونی همه‌ی اطلاعاتت رو برای همیشه پاک کنی.',
      '',
      'از دکمه‌های زیر هر بخشی رو که می‌خوای باز کن 👇',
    ].join('\n'),
    /** Returning user with at least one person. */
    returning:
      '🎂 خوش اومدی <b>{{name}}</b>!\n\n{{count}} نفر توی «یادته» ثبت شده و هر چیزی که می‌خوای از دکمه‌های زیر در دسترسه 👇',
    /** Returning user who never finished adding someone. */
    empty:
      '🎂 خوش اومدی <b>{{name}}</b>!\n\nهنوز کسی اضافه نکردی. اولین نفر رو بذار توی «یادته» — از «➕ افزودن شخص» شروع کن 👇',
    cta: '➕ اضافه کردن اولین نفر',
    /** Sent when the CTA deep link cannot be built. */
    ctaFallback: 'روی «➕ افزودن شخص» توی منو بزن تا شروع کنیم 🙂',
  },
  about: {
    text: [
      '📖 <b>درباره‌ی یادته</b>',
      '',
      '<b>یادته</b> یه دستیار کوچیکه که تولد آدم‌های مهم زندگیت رو نگه می‌داره و به‌موقع یادت میاره. هدفش ساده‌ست: <b>هیچ تولدی از قلم نیفته</b> و برای گرفتن یه یادآوری مجبور نباشی بی‌خیال کارهایی که واقعاً مهمن.',
      '',
      '<b>🎂 چیکار می‌کنم؟</b>',
      '• تولد هر کس رو با تاریخ شمسی نگه می‌دارم.',
      '• قبل از هر تولد چند بار یادت میارم: ۷ روز قبل، ۳ روز قبل، ۱ روز قبل و روز خود تولد.',
      '• کنار هر تولد، علایق و یادداشتی که کمکت می‌کنه یادت بمونه ذخیره می‌کنم.',
      '• توی «تولدها» همه رو به ترتیب نزدیک‌ترین تولد می‌چینم.',
      '',
      '<b>🧠 چطور کار می‌کنم؟</b>',
      'من با تاریخ‌های شمسی کار می‌کنم و «امروز» رو با منطقه زمانی خودت حساب می‌کنم. تاریخ تولد رو هر جوری راحتی بنویسی می‌فهمم: «۱۸ مهر ۱۳۸۰»، «۲ آبان» یا «2001-10-10». اگه سال نداشتی هم اشکالی نداره؛ سن الانش رو خودم حساب می‌کنم.',
      '',
      '<b>🔒 حریم خصوصی</b>',
      'همه‌چیز توی دیتابیس خودمه و فقط تو می‌بینیش. هیچ‌کس دیگه‌ای به لیستت دسترسی نداره و اطلاعاتت جایی پخش نمی‌شه.',
      'اگه هر وقت خواستی همه‌چیز رو پاک کنی، توی «⚙️ تنظیمات» دکمه‌ی «🗑 حذف همه‌ی اطلاعات من» هست؛ همه‌چیز برای همیشه پاک می‌شه و از نو از صفر شروع می‌کنیم.',
      '',
      '<b>⌨️ چطور باهاش کار کنم؟</b>',
      'از سه دکمه‌ی پایین صفحه استفاده کن:',
      '🎂 <b>تولدها</b> — فهرست نزدیک‌ترین تولدها',
      '➕ <b>افزودن شخص</b> — ثبت اسم، تولد، علایق و یادداشت',
      '⚙️ <b>تنظیمات</b> — روشن/خاموش کردن یادآوری‌ها، منطقه زمانی و حذف اطلاعات',
      '',
      'دستورها هم این‌هاست:',
      '/start — شروع یا برگشت به منو',
      '/about — همین راهنمای کامل',
      '/help — راهنمای سریع',
      '/cancel — لغو کاری که نیمه‌کاره رها کردی',
      '',
      '<b>💡 یه نکته</b>',
      'هر وقت وسط یه مرحله بودی و خواستی رها کنی، «❌ لغو» رو بفرست یا /cancel بزن. اگه چیزی لازم نبود (مثلاً علایق)، «-» رو بفرست تا ردش کنیم.',
      '',
      'همین. حالا یه نفر اضافه کن 🙂',
    ].join('\n'),
  },
  help: {
    text: 'ℹ️ <b>یادته چطور کار می‌کنه</b>\n\n🎂 <b>تولدها</b> — همه رو به ترتیب نزدیک‌ترین تولد\n➕ <b>افزودن شخص</b> — اسم، تولد شمسی، علایق و یادداشت\n⚙️ <b>تنظیمات</b> — خاموش/روشن کردن یادآوری‌ها، منطقه زمانی و حذف کامل اطلاعات\n\n<b>تاریخ‌ها</b> رو هرجوری راحتی بنویس؛ همه‌شون رو می‌فهمم:\n۱۸ مهر ۱۳۸۰ • ۲ آبان • 2001-10-10\n\n{{hint}}',
  },
  upcoming: {
    title: '🎂 <b>تولدها</b>',
    item: '{{index}}. <b>{{name}}</b>\n📅 {{date}} · ⏳ {{countdown}}',
    empty: '🎂 هنوز کسی ثبت نشده.\n\nاز دکمه «➕ افزودن شخص» شروع کن 🙂',
  },
  person: {
    title: '👤 <b>{{name}}</b>',
    birthday: '🎂 تولد: {{date}}',
    age: '🎂 تولد: {{date}} · {{age}} سال',
    countdown: '⏳ {{countdown}}',
    interests: '❤️ علایق',
    notes: '📝 یادداشت',
    reminders: '⏰ یادآوری‌ها: {{value}}',
  },
  /**
   * Quick picks: one tap instead of typing. Offered as inline buttons, so a
   * step that has a common answer can be finished without the keyboard at all.
   * Index-addressed, never sent through a callback payload.
   */
  presets: {
    name: [
      'مادر',
      'پدر',
      'همسر',
      'خواهر',
      'برادر',
      'دوست',
      'همکار',
      'رفیق',
      'معلم',
      'همسایه',
      'عمه',
      'خاله',
    ],
    interest: [
      'فوتبال',
      'گیم',
      'موسیقی',
      'فیلم',
      'کتاب',
      'قهوه',
      'شیرینی',
      'سفر',
      'ورزش',
      'تکنولوژی',
      'نقاشی',
      'طبیعت',
    ],
  },
  addPerson: {
    /** Shows how far along the user is, so the flow never feels endless. */
    progress: '📋 مرحله {{current}} از {{total}} · {{bar}}',
    askName:
      '👤 <b>اسمش چیه؟</b>\n\n💡 یکی از دکمه‌های پایین رو بزن، یا خودت بنویس.\n\n<i>مثلاً: مادر، رضا، دوست قدیمی پارسا</i>',
    askInterests:
      '❤️ <b>{{name}}</b> چی دوست داره؟\n\n💡 دکمه‌های پایین رو بزن تا انتخاب شه، یا خودت بنویس:\n\n<i>مثلاً: گیم، فوتبال، قهوه</i>{{current}}',
    askNotes:
      '📝 یه نکته که دوست داشته باشی یادت بمونه؟\n\n💡 مثلاً: شیرینی دوست داره، اهل سفره{{current}}',
    /** Appended when «⏮ قبلی» re-opens a step that already has an answer. */
    currentAnswer: '\n\nالان: <b>{{value}}</b>',
    /** Shown above the chip row of the name step. */
    chipsTitle: '👇 یکی رو بزن یا خودت بنویس:',
    /** Shown above the chip row of the interests step. */
    interestsChipsTitle: '👇 هرچی دوست داره انتخاب کن (می‌تونی چندتا بزنی):',
    /** Footer of the interests step once at least one chip is on. */
    interestsDone: '✅ همین‌ها کافیه',
    confirmation: '✅ <b>{{name}}</b> آماده‌ست. مطمئنی ذخیره بشه؟',
    invalidDate: '❌ این تاریخ رو نشناختم. یا از دکمه‌ها انتخاب کن، یا دوباره بنویس.',
    invalidName: '❌ یه اسم معتبر بنویس 🙂 یا یکی از دکمه‌های پایین رو بزن.',
    saved: '🎉 <b>{{name}}</b> اضافه شد. از یادش نمی‌رم 🎂',
    /** Shown right after saving: what happens next. */
    savedFooter:
      '⏰ قبل از تولدش {{count}} بار یادت میارم. از زیر هم می‌تونی علایق، یادداشت و یادآوری‌هاش رو ببینی.',
  },
  /**
   * §35 — the Jalali date picker of the add-person flow.
   *
   * Three screens (month → day → year) instead of one free-text answer. Typing
   * a date still works on every screen: the step handler is unchanged.
   */
  picker: {
    title: '🎂 تولد <b>{{name}}</b> کیه؟',
    askMonth: '۱️⃣ ماه تولدش رو انتخاب کن:',
    askDay: '۲️⃣ چندمه؟ · ماه <b>{{month}}</b>',
    askYear: '۳️⃣ سال تولدش رو انتخاب کن (اختیاری)',
    /** Progress of the picker itself, under the title. */
    subtitle: '{{done}} از ۳ مرحله انتخاب شد',
    /** "month and day picked, now the year" — shown above the year grid. */
    chosenSoFar: '✅ <b>{{date}}</b> انتخاب شد.',
    noYear: '🤷 سال رو نمی‌دونم',
    backScreen: '↩️ یه قدم عقب',
    editName: '✏️ اسم رو عوض کن',
    prevPage: '◀️ قبلی',
    nextPage: 'بعدی ▶️',
    /** A typed birth year that has not happened yet. */
    futureYear: '⚠️ سال تولد نمی‌تونه بعد از امسال باشه؛ یه سال دیگه انتخاب کن.',
    /** The day does not exist in the month chosen a screen earlier. */
    invalidDay: '⚠️ این ماه این تعداد روز نداره؛ یه روز دیگه بزن.',
    /** Always the last line: the escape hatch that needs no buttons. */
    typeHint: '✍️ یا خودت بنویس: <b>۱۸ مهر ۱۳۸۰</b> · <b>۲ آبان</b>',
    /** The year on screen does not exist for the chosen Esfand 30. */
    yearMismatch: '⚠️ اسفند ۳۰ فقط توی سال‌های کبیسه وجود داره؛ یه سال دیگه بزن.',
    footerCancel: '❌ لغو',
  },
  edit: {
    choose: '✏️ کدوم رو می‌خوای عوض کنی؟',
    askName: '✏️ اسم جدیدش رو بفرست.\n\nالان: <b>{{current}}</b>',
    askBirthday: '✏️ تولد جدیدش رو بفرست.\n\nالان: <b>{{current}}</b>',
    askNotes: '📝 یادداشت جدید رو بفرست.\n\nبرای پاک کردنش «-» رو بفرست.',
    askInterests: '❤️ علایق جدید رو با کاما جدا کن و بفرست.\n\nبرای پاک کردن همه «-» رو بفرست.',
    /** Edit is typed-only, so the picker's "pick another year" wording does not fit. */
    invalidDate: '❌ این تاریخ رو نشناختم. یه بار دیگه بنویس؛ مثلاً <b>۱۸ مهر ۱۳۸۰</b>.',
    futureYear: '⚠️ سال تولد نمی‌تونه بعد از امسال باشه؛ یه تاریخ درست بفرست.',
    updatedField: '✅ به‌روز شد.',
  },
  interests: {
    title: '❤️ علایق <b>{{name}}</b>',
    item: '• {{title}}',
    add: '➕ افزودن علاقه',
    empty: 'هنوز علاقه‌ای ثبت نشده.',
    askAdd: '❤️ علاقه جدید رو بنویس. چند مورد هم می‌تونی با کاما جدا کنی.',
    added: '✅ «{{title}}» اضافه شد.',
    removed: '🗑 «{{title}}» حذف شد.',
  },
  reminders: {
    title: '⏰ یادآوری تولد <b>{{name}}</b>',
    /**
     * Toggle marks. A green check reads as "on" at a glance on every client,
     * which the old ☑️/⬜️ pair did not.
     */
    on: '✅',
    off: '⬜️',
    item: '{{mark}} {{label}}',
    day0: 'روز تولد',
    daysBefore: '{{count}} روز قبل',
    /** Button-sized variant: the question above it already says "how many days". */
    daysShort: '{{count}} روز',
    /** Header of the reminder grid on the confirmation screen. */
    askWhen: '⏰ کِی یادت بیارم؟',
    /** How many offsets are currently on. */
    selectionCount: '{{count}} یادآوری روشنه',
    resetDefaults: '🔄 پیش‌فرض',
    save: '✅ ذخیره و ثبت',
    legend: '<i>✅ یعنی یادت میارم · ⬜️ یعنی نه</i>',
  },
  /** Phase 4 — group birthdays. */
  group: {
    title: '🎂 <b>تولدهای {{name}}</b>',
    announcementsOn: '⏰ اعلان تولد: <b>روشن</b>',
    announcementsOff: '🔕 اعلان تولد: <b>خاموش</b>',
    empty: 'هنوز کسی در لیست تولدهای گروه نیست.',
    item: '{{index}}. <b>{{name}}</b> — {{date}} · {{countdown}}',
    help: [
      '<b>راهنمای گروه</b>',
      '',
      '<code>/group</code> — دیدن تولدهای گروه',
      '<code>/group add نام | ۱۸ مهر ۱۳۸۰</code> — افزودن تولد (سال اختیاری)',
      '<code>/group remove ۲</code> — حذف مورد شماره ۲',
      '<code>/group on</code> / <code>/group off</code> — روشن/خاموش کردن اعلان تولد',
      '<code>/pool help</code> — استخر هدیهٔ مشترک گروه',
      '',
      '👮 برای اینکه ربات بتواند نقش ادمین‌ها را بررسی کند، آن را <b>ادمین گروه</b> کن.',
      '⚠️ اگر دستورها در گروه جواب نداد، Privacy Mode را در BotFather خاموش کن یا دستور را با <code>@نام‌ربات</code> بفرست.',
      '🔒 فقط تولدهایی که ادمین گروه اینجا اضافه می‌کند دیده می‌شوند؛ اطلاعات شخصی اعضا از چت خصوصی به گروه نمی‌آید.',
    ].join('\n'),
    adminOnly: '⛔ فقط ادمین گروه می‌تواند این کار را انجام دهد.',
    groupOnly:
      '🎂 تولدهای گروه فقط داخل گروه کار می‌کند.\n\nربات را به گروه اضافه کن و ادمینش کن، بعد <code>/group</code> را بفرست.',
    privateOnly: '🔒 این دستور فقط در چت خصوصی با ربات کار می‌کند.',
    addUsage: '📝 برای افزودن: <code>/group add رضا | ۱۸ مهر</code>',
    added: '✅ <b>{{name}}</b> به تولدهای گروه اضافه شد.',
    removed: '🗑 <b>{{name}}</b> از تولدهای گروه حذف شد.',
    invalid: '❌ تاریخ را نشناختم. مثل <code>/group add رضا | ۱۸ مهر</code> بفرست.',
    full: 'لیست تولدهای گروه پر شده است.',
    notFound: '🔍 موردی با این شماره پیدا نشد.',
    enabled: '✅ اعلان تولد در گروه روشن شد.',
    disabled: '🔕 اعلان تولد در گروه خاموش شد.',
    intro:
      '🎂 سلام! من «یادته» هستم.\n\nتولدهای گروه را نگه می‌دارم و می‌توانم صبح روز تولد در گروه اعلام کنم.\n\n{{help}}',
    announcement: '🎉 <b>امروز تولد {{name}} است!</b>\n\nبهش تبریک بگو 🎂',
  },
  /** Phase 5 — one shared gift pool per group; contributions only, no payment. */
  pool: {
    title: '🎁 <b>{{title}}</b>',
    target: '🎯 هدف: <b>{{amount}} تومان</b>',
    privacyLabel: '🔐 نمایش: {{privacy}}',
    privacyAmount: 'نام و مبلغ',
    privacyName: 'فقط نام',
    privacyAnonymous: 'ناشناس',
    progress: '<code>{{bar}}</code> <b>{{percent}}٪</b>',
    total: '💰 جمع‌شده: <b>{{total}}</b> از {{target}} تومان',
    remaining: '{{amount}} تومان تا هدف',
    reached: '🎉 هدف کامل شد!',
    over: '🔥 {{amount}} تومان بیشتر از هدف',
    contributorsTitle: '👥 مشارکت‌ها',
    contributorAmount: '• {{name}} — {{amount}} تومان',
    contributorName: '• {{name}}',
    anonymousSummary: '👥 {{count}} نفر مشارکت کرده‌اند',
    moreContributors: '… و {{count}} نفر دیگر',
    empty: 'هنوز کسی سهمی ثبت نکرده.',
    none: '🎁 هنوز استخر هدیه‌ای در این گروه نیست.\n\nبرای ساخت: <code>/pool new کادوی تولد علی | ۶٬۰۰۰٬۰۰۰</code>\nراهنما: <code>/pool help</code>',
    noPool: '🔍 استخری در این گروه نیست. با <code>/pool new عنوان | مبلغ</code> بساز.',
    help: [
      '<b>🎁 استخر هدیهٔ مشترک گروه</b>',
      '',
      '<code>/pool</code> — دیدن استخر و پیشرفت',
      '<code>/pool new کادوی تولد علی | ۶٬۰۰۰٬۰۰۰</code> — ساخت استخر (ادمین)',
      '<code>/pool new ... | name</code> — نمایش فقط نام',
      '<code>/pool new ... | anonymous</code> — نمایش ناشناس',
      '<code>/pool pay ۱٬۰۰۰٬۰۰۰</code> — ثبت/به‌روزرسانی سهم شما',
      '<code>/pool remove</code> — حذف سهم شما',
      '<code>/pool privacy amount|name|anonymous</code> — تغییر نمایش (ادمین)',
      '<code>/pool delete</code> — حذف استخر (ادمین)',
      '',
      'ℹ️ در این مرحله فقط سهم ثبت می‌شود؛ پرداخت واقعی انجام نمی‌شود.',
    ].join('\n'),
    payUsage: '💸 ثبت سهم شما: <code>/pool pay مبلغ</code>',
    created: '✅ استخر «{{title}}» ساخته شد.',
    exists: '⚠️ این گروه یک استخر فعال دارد. اول با <code>/pool delete</code> آن را ببند.',
    contributed: '✅ سهم شما ثبت شد.',
    updated: '✅ سهم شما به‌روز شد.',
    removed: '🗑 سهم شما از استخر حذف شد.',
    notContributed: 'ℹ️ شما هنوز سهمی ثبت نکرده‌اید.',
    deleted: '🗑 استخر هدیه حذف شد.',
    privacyChanged: '✅ نمایش مشارکت‌ها: <b>{{privacy}}</b>',
    adminOnly: '⛔ ساخت، حذف و تغییر نمایش استخر فقط با ادمین گروه است.',
    invalidCreate: '❌ ساختار را نشناختم.\nمثال: <code>/pool new کادوی تولد علی | ۶٬۰۰۰٬۰۰۰</code>',
    invalidAmount:
      '❌ مبلغ را نشناختم. یک عدد مثبت به تومان بفرست: <code>/pool pay ۱٬۰۰۰٬۰۰۰</code>',
    invalidPrivacy:
      '❌ حالت نمایش را نشناختم. یکی از <code>amount</code>، <code>name</code> یا <code>anonymous</code> را بفرست.',
    full: 'تعداد مشارکت‌های استخر پر شده است.',
    groupOnly:
      '🎁 استخر هدیه فقط داخل گروه کار می‌کند.\n\nربات را به گروه اضافه کن، بعد <code>/pool new کادوی تولد علی | ۶٬۰۰۰٬۰۰۰</code> را بفرست.',
  },
  /** Phase 6 — per-person birthday checklist and important dates. */
  planner: {
    checklistTitle: '🎂 <b>چک‌لیست تولد {{name}}</b>',
    checklistProgress: '✅ {{done}} از {{total}} کار انجام شده',
    checklistItem: '{{index}}. {{check}} {{title}}',
    checklistItemDone: '☑️',
    checklistItemTodo: '⬜',
    checklistEmpty: 'چک‌لیستی ثبت نشده.',
    checklistAddButton: '🆕 افزودن کار',
    checklistSeedButton: '🌱 چک‌لیست پیش‌فرض',
    checklistRemoveButton: '🗑 حذف با شماره',
    checklistAskAdd: '📝 کار جدید چک‌لیست را بنویس.',
    checklistAdded: '✅ «{{title}}» به چک‌لیست اضافه شد.',
    checklistRemoved: '🗑 حذف شد.',
    checklistSeeded: '🌱 چک‌لیست پیش‌فرض ساخته شد.',
    checklistInvalidRemove: '❌ شماره را نشناختم. یک شماره از لیست بفرست.',
    checklistNotFound: '🔍 موردی با این شماره نیست.',
    checklistFull: 'چک‌لیست پر شده است.',
    checklistSeedConflict: 'چک‌لیست خالی نیست؛ برای قالب پیش‌فرض اول کارها را حذف کن.',
    checklistAskRemove: '🗑 کدام کار حذف شود؟ شماره را بفرست:\n\n{{list}}',
    datesTitle: '📅 <b>تاریخ‌های مهم {{name}}</b>',
    datesEmpty: 'تاریخ مهمی ثبت نشده.',
    datesItem: '{{index}}. {{icon}} <b>{{label}}</b> — {{date}} · {{countdown}}{{years}}',
    datesCountdownToday: 'امروز',
    datesPast: 'برگزار شد',
    datesYears: ' ({{count}} سال)',
    labelAnniversary: 'سالگرد',
    labelWedding: 'سالگرد ازدواج',
    labelFriendship: 'سالگرد دوستی',
    labelCustom: '{{title}}',
    datesAddButton: '➕ افزودن تاریخ',
    datesRemoveButton: '🗑 حذف با شماره',
    datesAskAdd:
      '📅 تاریخ مهم را بفرست:\n<code>نوع | تاریخ</code>\n\nمثال:\n<code>wedding | ۱۸ مهر ۱۳۹۰</code>\n<code>custom | ۲۱ آذر | جشن خانه</code>\n<code>friendship | ۵ اردیبهشت | once</code>\n\nنوع‌ها: <code>anniversary</code> (سالگرد)، <code>wedding</code> (ازدواج)، <code>friendship</code> (دوستی)، <code>custom</code> (سفارشی)\n<code>once</code> یعنی فقط یک‌بار و بدون تکرار.',
    datesAdded: '✅ «{{label}}» ثبت شد.',
    datesRemoved: '🗑 حذف شد.',
    datesInvalid:
      '❌ نشناختم. این قالب را بفرست:\n<code>نوع | تاریخ</code>\nمثال: <code>wedding | ۱۸ مهر ۱۳۹۰</code>',
    datesNotFound: '🔍 موردی با این شماره نیست.',
    datesFull: 'تعداد تاریخ‌های مهم پر شده است.',
    datesAskRemove: '🗑 کدام تاریخ حذف شود؟ شماره را بفرست:\n\n{{list}}',
  },
  /** Phase 7 — birthday history, interest timeline and gift avoidance. */
  personalization: {
    historyTitle: '📖 <b>پروفایل و تاریخچهٔ {{name}}</b>',
    historyBirthday: '🎂 تولد: {{date}}',
    historyInterests: '❤️ علایق: {{list}}',
    historyNoInterests: '❤️ علایق: —',
    historyNotes: '📝 {{notes}}',
    historyBudget: '💰 بودجه: {{value}}',
    giftsTitle: '🎁 کادوهای قبلی',
    giftsEmpty: 'هنوز کادویی ثبت نشده.',
    giftsYear: '{{year}}: {{items}}',
    giftsItem: '{{title}}{{notes}}',
    giftsNotes: ' — {{notes}}',
    giftsUnknownYear: 'سال نامشخص: {{items}}',
    changesTitle: '📈 سیر علاقه‌ها',
    changesEmpty: 'هنوز تغییری ثبت نشده.',
    changesItem: '{{date}}: {{details}}',
    changesAdded: '+{{titles}}',
    changesRemoved: '−{{titles}}',
    changesBoth: '+{{added}} · −{{removed}}',
    similarTitle: '⚠️ مشابه کادوی قبلی: {{titles}}',
    similarWishlist: '⚠️ این گزینه شبیه کادوهایی است که قبلاً خریده‌ای: {{titles}}',
  },
  /** §4 — gift ideas, history, wishlist and budget. */
  gifts: {
    title: '🎁 <b>هدیه‌های {{name}}</b>',
    budgetLabel: '💰 <b>بودجه:</b> {{value}}',
    budgetUnset: 'تعیین نشده',
    budgetRange: '{{min}} تا {{max}} تومان',
    budgetFrom: 'از {{min}} تومان',
    budgetTo: 'تا {{max}} تومان',
    ideasTitle: '❤️ <b>ایده‌ها</b>',
    idea: '• <b>{{title}}</b> — {{reason}}',
    wishlistTitle: '📝 <b>ویشلیست</b>',
    wishlistItem: '• {{title}}{{price}}',
    wishlistPrice: ' — {{price}} تومان',
    wishlistEmpty: 'هنوز چیزی به ویشلیست اضافه نشده.',
    moreWishlist: '… و {{count}} مورد دیگر',
    historyTitle: '🎁 <b>تاریخچه هدیه</b>',
    historyItem: '• {{year}} — {{title}}',
    historyNoYear: '• {{title}}',
    historyNotes: '\n  📝 {{notes}}',
    historyEmpty: 'هنوز هدیه‌ای ثبت نشده.',
    moreHistory: '… و {{count}} مورد دیگر',
    addWishlist: '➕ ویشلیست',
    addGift: '🎁 ثبت هدیه',
    editBudget: '💰 بودجه',
    remove: '🗑 {{title}}',
    removeByNumber: '🗑 حذف با شماره',
    askRemove: '🗑 شمارهٔ موردی که می‌خوای از ویشلیست حذف کنی رو بفرست:\n\n{{list}}',
    invalidRemove: '❌ شماره رو نشناختم. یه شماره از لیست بفرست.',
    askWishlist:
      '📝 اسم هدیه یا چیزی که می‌خواد رو بنویس.\n\nاگه قیمتش رو هم می‌دونی با «|» اضافه کن: <b>کتاب | ۵۰۰۰۰۰</b>',
    askGift: '🎁 چه هدیه‌ای دادی؟\n\nاگه سالش رو یادت هست با «|» بنویس: <b>کتاب | ۱۴۰۴</b>',
    askBudget:
      '💰 حداقل و حداکثر بودجه رو با خط تیره بنویس (تومان):\n\n<b>۵۰۰۰۰۰-۲۰۰۰۰۰۰</b>\nبرای پاک کردن «-» رو بفرست.',
    invalidWishlist: '❌ اسم هدیه رو نشناختم. دوباره بنویس.',
    invalidGift: '❌ عنوان هدیه رو نشناختم. دوباره بنویس.',
    invalidBudget: '❌ بودجه رو نشناختم. مثل «۵۰۰۰۰۰-۲۰۰۰۰۰۰» بنویس، یا برای پاک کردن «-» بفرست.',
    addedWishlist: '✅ به ویشلیست اضافه شد.',
    addedGift: '✅ هدیه ثبت شد.',
    budgetSaved: '✅ بودجه ذخیره شد.',
    removed: '🗑 از ویشلیست حذف شد.',
  },
  /**
   * Phase 3 — AI layer.
   *
   * The consent copy is intentionally explicit about what leaves the bot. A
   * vague "برای بهبود تجربه" would not be informed consent.
   */
  ai: {
    title: '🤖 <b>دستیار هوشمند {{name}}</b>',
    subtitle: 'برای این شخص چه کاری انجام بدم؟',
    privacy:
      '🔒 فقط اسم، علایق، یادداشت، سن، بودجه و تاریخچهٔ هدیهٔ <b>همین شخص</b> به سرویس هوش مصنوعی فرستاده می‌شود؛ نه آیدی تلگرام، نه یوزرنیم و نه بقیهٔ لیستت.',
    giftButton: '🎁 پیشنهاد کادو',
    messageButton: '✍️ نوشتن پیام تولد',
    storyButton: '📸 کپشن استوری',
    consentTitle: '🤖 <b>فعال‌کردن دستیار هوشمند</b>',
    consentBody: [
      'برای ساختن پیشنهاد کادو، پیام تولد و کپشن، بخشی از اطلاعات این شخص به یک سرویس هوش مصنوعی بیرونی فرستاده می‌شود:',
      '',
      '• اسم، سن، علایق و یادداشت',
      '• بودجه، ویش‌لیست و تاریخچهٔ هدیه‌ها',
      '',
      'این اطلاعات برای پاسخ به همین درخواست استفاده می‌شود و آیدی تلگرام، یوزرنیم یا لیست کامل افراد فرستاده نمی‌شود.',
      '',
      '🤖 متن تولیدشده ممکن است نادرست باشد؛ قبل از استفاده بازبینی کن.',
      '🔕 هر وقت بخواهی می‌توانی از «⚙️ تنظیمات → 🤖 هوش مصنوعی» خاموشش کنی.',
    ].join('\n'),
    consentAccept: '✅ موافقم، روشن کن',
    consentDecline: '❌ نه، بی‌خیال',
    consentGranted: '✅ دستیار هوشمند روشن شد.',
    consentRevoked: '🔕 دستیار هوشمند خاموش شد.',
    consentRequired: 'برای این کار اول باید دستیار هوشمند را روشن کنی.',
    toneTitle: '✍️ <b>پیام تولد برای {{name}}</b>',
    tonePrompt: 'لحن پیام چطور باشه؟',
    tone: {
      emotional: '❤️ احساسی',
      funny: '😂 خنده‌دار',
      friendly: '😊 صمیمی',
      formal: '🧑‍💼 رسمی',
      short: '✨ کوتاه',
    },
    working: '⏳ دارم فکر می‌کنم... چند لحظه صبر کن.',
    giftTitle: '🎁 <b>پیشنهادهای کادو برای {{name}}</b>',
    giftItem: '{{index}}. <b>{{title}}</b> — {{reason}}{{price}}',
    giftPrice: '\n   💰 حدود {{price}} تومان',
    giftBudgetNote: '💰 بودجه: {{budget}}',
    giftFiltered: '\n\n<i>{{count}} پیشنهاد خارج از بودجه یا تکراری حذف شد.</i>',
    giftHint: 'این‌ها پیشنهاد اولیه‌اند؛ قیمت و سلیقه را قبل از خرید چک کن.',
    messageTitle: '✍️ <b>پیام تولد برای {{name}}</b>',
    messageHint: 'می‌تونی همین متن رو کپی کنی و برای {{name}} بفرستی.',
    storyTitle: '📸 <b>کپشن‌های {{name}}</b>',
    storyLabel: '<b>استوری اینستاگرام</b>\n{{value}}',
    statusLabel: '<b>وضعیت تلگرام</b>\n{{value}}',
    captionLabel: '<b>کپشن پست</b>\n{{value}}',
    noBudgetMatch:
      'با این بودجه و هدیه‌های قبلی، پیشنهاد مطمئنی پیدا نکردم. بودجه را کمی بالاتر ببر یا از ایده‌های ثابت صفحهٔ هدیه استفاده کن.',
    rateMinute: 'یه کم تند رفتی 🙂 تا {{seconds}} ثانیهٔ دیگه دوباره امتحان کن.',
    rateDay: 'سهم امروزت از دستیار هوشمند تمام شد. فردا دوباره سر بزن.',
    rateTokens: 'سهم امروزت از دستیار هوشمند تمام شد. فردا دوباره سر بزن.',
    unavailable: 'الان نتوانستم جواب بسازم. کمی بعد دوباره امتحان کن.',
    notConfigured: 'هوش مصنوعی هنوز برای این نصب تنظیم نشده.',
  },
  delete: {
    confirm: '🗑 <b>{{name}}</b> رو حذف کنم؟\n\nدیگه برنمی‌گردتش.',
    confirmYes: 'آره، حذف کن',
    confirmNo: 'نه، بی‌خیال',
    done: '🗑 <b>{{name}}</b> حذف شد.',
  },
  settings: {
    title: '⚙️ <b>تنظیمات</b>',
    remindersOn: '🔔 یادآوری‌ها: روشن',
    remindersOff: '🔕 یادآوری‌ها: خاموش',
    timezoneCurrent: '🌍 منطقه زمانی: <b>{{value}}</b>',
    languageCurrent: '🗣 زبان: <b>{{value}}</b>',
    saved: '✅ ذخیره شد.',
    savedTimezone: '✅ منطقه زمانی ذخیره شد: <b>{{value}}</b>',
    languageOnlyFa: '🗣 فعلاً فقط فارسی پشتیبانی می‌شه.',
    selectTimezone:
      '🌍 منطقه زمانی‌ات رو انتخاب کن:\n\nالان روی <b>{{value}}</b> تنظیم شده.\n«امروز» و «فردا» بر اساس همین حساب می‌شن.',
    adminButton: '📊 آمار (ادمین)',
    aiButtonOn: '🤖 هوش مصنوعی: روشن',
    aiButtonOff: '🤖 هوش مصنوعی: خاموش',
    aiOn: '🤖 دستیار هوشمند: روشن',
    aiOff: '🤖 دستیار هوشمند: خاموش',
    aiHint:
      '🤖 هوش مصنوعی اختیاری است. با روشن‌کردنش، برای هر درخواست فقط اطلاعات همان شخص فرستاده می‌شود؛ جزئیات را قبل از تأیید می‌بینی.',
    aiSaved: '✅ وضعیت دستیار هوشمند ذخیره شد.',
    dataButton: '🗑 حذف همه‌ی اطلاعات من',
    dataHint: 'می‌خوای بات هیچی ازت نگه نداره؟ دکمه‌ی پایین رو بزن.',
    dataTitle: '🗑 <b>حذف همه‌ی اطلاعات</b>',
    dataBody: [
      'این کار برگشت‌پذیر نیست. با تأیید، این‌ها برای همیشه پاک می‌شن:',
      '',
      '• همه‌ی افرادی که ثبت کردی، با اسم و تاریخ تولدشون',
      '• علایق، یادداشت‌ها و یادآوری‌های هرکدوم',
      '• تاریخچه‌ی یادآوری‌هایی که فرستادم',
      '• تنظیماتت: منطقه زمانی، زبان و روشن یا خاموش بودن یادآوری‌ها',
      '',
      'بعد از حذف، هر وقت برگردی بات از صفر شروع می‌کنه — انگار تازه اومدی 🙂',
    ].join('\n'),
    dataConfirmYes: 'بله، همه‌چیز رو پاک کن',
    dataConfirmNo: 'نه، بی‌خیال',
    dataErased: [
      '🧹 <b>همه‌ی اطلاعاتت پاک شد</b>',
      '',
      'افراد، تاریخ تولدها، علایق، یادداشت‌ها، یادآوری‌ها و تنظیماتت برای همیشه حذف شدند.',
      '',
      'از این به بعد هیچی ازت ذخیره نمی‌شه. هر وقت خواستی از نو شروع کنیم، /start رو بزن 🙂',
    ].join('\n'),
    planCurrent: '💎 طرح: <b>{{plan}}</b>',
    calendarButton: '📅 تقویم گوشی',
    familyButton: '👨‍👩‍👧 خانواده',
    subscriptionButton: '💎 اشتراک',
  },
  plans: {
    title: '💎 <b>طرح‌های Yadette</b>',
    current: 'طرح فعلی: <b>{{plan}}</b> · سقف افراد: <b>{{limit}}</b>',
    expires: '⏳ اعتبار تا: <b>{{date}}</b>',
    freeTitle: '🎁 <b>رایگان</b>',
    freeFeatures: 'تا {{limit}} نفر · یادآوری تلگرام · جستجو و تقویم',
    plusTitle: '💎 <b>Plus</b>',
    plusFeatures: 'افراد نامحدود · خروجی تقویم گوشی با آلارم · همه‌ی امکانات',
    familyTitle: '👨‍👩‍👧 <b>خانواده</b>',
    familyFeatures: 'تا {{seats}} حساب · همه‌ی امکانات Plus · یک پرداخت برای خانواده',
    pricesTitle: '<b>قیمت‌ها</b>',
    monthly: 'ماهانه',
    yearly: 'سالانه',
    renew: '🔄 تمدید / تغییر طرح',
    upgrade: '💎 ارتقا به Plus',
    upgradeHint:
      'برای این کار به Plus یا خانواده نیاز داری. از «⚙️ تنظیمات → 💎 اشتراک» ارتقا بده.',
    familyShort: 'خانواده',
    chooseHint: 'یکی از طرح‌های بالا رو انتخاب کن 👇',
  },
  payment: {
    title: '💳 <b>پرداخت</b>',
    planLine: '{{plan}} · {{period}} · {{price}}',
    starsLine: '⭐ معادل Telegram Stars: {{stars}}',
    usdtLine: '🪙 معادل کریپتو: {{usdt}}',
    chooseMethod: 'روش پرداخت رو انتخاب کن 👇',
    created: '🧾 سفارش {{plan}} ({{period}}) ساخته شد.',
    sandboxBody:
      '🧪 این پرداخت در حالت Sandbox است. هیچ پولی کم نمی‌شه؛ با دکمه‌ی «تأیید پرداخت آزمایشی» اشتراک فعال می‌شه.',
    zarinpalBody:
      '💳 با دکمه‌ی زیر به درگاه بانکی می‌ری. بعد از پرداخت موفق، اشتراک خودکار فعال می‌شه.',
    starsBody: '⭐ با دکمه‌ی زیر فاکتور Telegram Stars باز می‌شه.',
    cardBody:
      '🏦 مبلغ {{amount}} رو به کارت زیر واریز کن:\n\n<code>{{card}}</code>\nبه نام: <b>{{holder}}</b>\n\nبعد از واریز، «ثبت رسید» رو بزن و شماره پیگیری/۴ رقم آخر کارتت رو بفرست.',
    cryptoBody:
      '🪙 مبلغ {{amount}} روی شبکه <b>{{network}}</b> به آدرس زیر بفرست:\n\n<code>{{wallet}}</code>\n\nبعد از تراکنش، «ثبت رسید» رو بزن و هش تراکنش رو بفرست.',
    expires: '⏳ این سفارش تا {{date}} معتبره.',
    sandboxPay: '🧪 تأیید پرداخت آزمایشی',
    submitReceipt: '📤 ثبت رسید / هش تراکنش',
    status: '📊 وضعیت اشتراک',
    approve: '✅ تأیید',
    reject: '❌ رد',
    success: '✅ پرداخت تأیید شد. طرح <b>{{plan}}</b> فعاله.',
    successUntil: '📅 اعتبار تا {{date}}',
    successHint: 'از «⚙️ تنظیمات → 📅 تقویم گوشی» می‌تونی فایل تقویم با آلارم بگیری.',
    failed: '❌ پرداخت تأیید نشد.',
    failedHint: 'اگه پولی کم شده، رسید رو دوباره بفرست یا با پشتیبانی تماس بگیر.',
    adminTitle: '🧾 <b>پرداخت دستی در انتظار تأیید</b>',
    adminLine: '{{plan}} · {{period}} · {{amount}}',
    receiptPrompt: 'شماره پیگیری، ۴ رقم آخر کارت یا هش تراکنش رو بفرست:',
    receiptSaved: '✅ رسید ثبت شد. بعد از بررسی، اشتراک فعال می‌شه.',
    notPending: 'این سفارش دیگه قابل پرداخت نیست.',
    alreadyPaid: 'این پرداخت قبلاً تأیید شده.',
    adminOnly: '⛔ این دستور فقط برای مدیره.',
    noAdmin: '⚙️ هنوز ADMIN_TELEGRAM_IDS تنظیم نشده.',
    noPending: '📭 پرداخت دستی در انتظار تأیید وجود نداره.',
    method: {
      zarinpal: '💳 درگاه بانکی',
      stars: '⭐ Telegram Stars',
      card: '🏦 کارت به کارت',
      crypto: '🪙 کریپتو',
      sandbox: '🧪 پرداخت آزمایشی',
    },
  },
  family: {
    title: '👨‍👩‍👧 <b>خانواده</b>',
    status: 'نقش: <b>{{role}}</b> · ظرفیت: {{seats}} از {{max}}',
    owner: 'مالک',
    member: 'عضو',
    empty: 'هنوز عضوی نداری. لینک دعوت رو بفرست تا اضافه بشن.',
    members: '<b>اعضا</b>',
    inviteHint: 'با دکمه‌ی «دعوت» یک لینک می‌گیری؛ حداکثر ظرفیت طرح خانواده رعایت می‌شه.',
    memberHint: 'تو عضو طرح خانواده‌ای و تا وقتی اشتراک مالک فعاله، Plus داری.',
    invite: '🔗 ساخت لینک دعوت',
    leave: '🚪 خروج از خانواده',
    remove: '❌ حذف عضو',
    removeNamed: '❌ حذف {{name}}',
    link: '🔗 لینک دعوت:\n<code>{{link}}</code>\n\nاین لینک رو برای عضو بفرست. با باز کردنش، خودکار به خانواده اضافه می‌شه.',
    joined: '✅ به خانواده اضافه شدی. تا وقتی اشتراک مالک فعاله، Plus داری.',
    left: '🚪 از خانواده خارج شدی.',
    removed: '✅ عضو حذف شد.',
    full: 'ظرفیت خانواده پر است.',
    invalid: 'این لینک دعوت معتبر نیست یا منقضی شده.',
    ownPlan: 'تو خودت طرح فعال داری؛ برای پیوستن به خانواده اول باید طرح خودت تموم بشه.',
    notActive: 'طرح خانواده فعال نیست.',
    ownerCannotLeave: 'مالک خانواده نمی‌تونه خارج بشه؛ می‌تونه اعضا رو حذف کنه.',
  },
  notification: {
    upcoming: '🎂 تولد <b>{{name}}</b> داره نزدیک می‌شه!',
    daysLeft: '⏳ {{count}} مونده.',
    date: '📅 {{date}}',
    age: '🎂 {{age}} سالش می‌شه',
    interests: '❤️ علایقش:\n{{list}}',
    footer: 'یه چیزی براش توی ذهنت جوشیدن؟ 😉',
    today: '🎉 امروز تولد <b>{{name}}</b> هست!',
    todayBody:
      'اگه هنوز براش کاری نکردی، امروز بهترین فرصته. ❤️\n\n<i>هر سال یه سال دیگه باهاش!</i>',
  },
  countdown: {
    today: 'امروز',
    tomorrow: 'فردا',
    inDays: '{{count}} روز دیگه',
    /** Just the number and the unit, for sentences that supply their own verb. */
    daysCount: '{{count}} روز',
  },

  /** §3.1 — the home screen. */
  dashboard: {
    title: '🎂 <b>تولدهای نزدیک</b>',
    todayHeading: '🔴 امروز',
    weekHeading: '🟠 این هفته',
    laterHeading: '🟢 بعداً',
    emptyToday: 'امروز تولد کسی نیست 🙂',
    emptyWeek: 'این هفته هم تولدی نداریم.',
    emptyLater: 'تولد دیگه‌ای در پیش نیست.',
    /** No people at all: a different message, because the buckets are moot. */
    noneAtAll: 'هنوز کسی ثبت نکردی.\n\nاز «➕ افزودن شخص» شروع کن 🙂',
    item: '• <b>{{name}}</b> · 📅 {{date}}{{age}}',
    ageSuffix: ' · {{age}} سال',
    /** The three numbers the roadmap asks for above the buckets. */
    summary: '👥 {{people}} نفر ثبت شده · 🎂 {{monthCount}} تولد در {{monthName}}',
    nextUp: '⏳ نزدیک‌ترین تولد: <b>{{name}}</b> · {{countdown}}',
  },
  search: {
    title: '🔎 <b>جستجوی افراد</b>',
    prompt:
      'اسم، علاقه‌مندی یا کلمه‌ای از یادداشت رو بنویس.\n\n💡 مثلاً: <b>فوتبال</b>، <b>مادر</b>، <b>قهوه</b>',
    resultsTitle: '🔎 نتیجه برای «<b>{{query}}</b>»',
    resultsCount: '{{count}} نفر پیدا شد.',
    item: '• <b>{{name}}</b> · 🎂 {{date}} · ⏳ {{countdown}}',
    empty:
      'کسی با «{{query}}» پیدا نشد.\n\n💡 یه چیز دیگه امتحان کن، یا اگه مطمئنی این شخص رو ثبت نکردی، همین‌جا اضافه‌اش کن.',
    tooShort: '🔍 یه کم بیشتر بنویس — حداقل {{min}} حرف.',
    hint: '💡 جستجو توی اسم، علاقه‌مندی‌ها و یادداشت‌ها انجام می‌شه.',
  },
  calendar: {
    title: '📅 <b>تقویم تولدها</b>',
    monthHeading: '<b>{{monthName}} {{year}}</b>',
    /** One line per day that has a birthday. */
    day: '📆 {{day}} {{monthName}} — {{names}}',
    /** Collapses the tail of a crowded day instead of overflowing Telegram's limit. */
    moreNames: 'و {{count}} نفر دیگر',
    /** Collapses the tail of a crowded month. */
    moreDays: '… و {{count}} روز دیگر',
    empty: 'این ماه تولدی ثبت نشده 🙂',
    otherMonths: '👀 بقیه‌ی ماه‌ها',
    prevMonth: '◀️ ماه قبل',
    nextMonth: 'ماه بعد ▶️',
    legend: '💡 فقط تولدهای همین ماه رو می‌بینی. برای بقیه از «🎂 تولدها» استفاده کن.',
    thisMonth: '📅 همین ماه',
    export: '📅 دریافت تقویم گوشی',
    linkReady: [
      '📅 <b>تقویم تولدها آماده‌ست.</b>',
      '',
      '📲 «افزودن به تقویم» را بزن؛ مرورگر فایل را به Calendar می‌دهد. اگر دانلود شد، از Downloads بازش کن و «Add All» را بزن — آلارم‌ها همراهشان هستند.',
      '🔄 «اشتراک خودکار» تقویم را همیشه به‌روز نگه می‌دارد؛ ولی Calendar ممکن است آلارم‌های فید را نادیده بگیرد.',
      '',
      '⚠️ اپ <b>Reminders</b> آیفون ایمپورت فایل ندارد؛ یادآوری‌های خود بات سر جایشان هستند.',
      '🔒 این لینک شخصی است؛ هر کسی داشته باشد تقویم را می‌بیند.',
    ].join('\n'),
    addToPhone: '📲 افزودن به تقویم',
    subscribeAction: '🔄 اشتراک خودکار',
    exported: [
      '📅 <b>فایل تقویم آماده شد.</b>',
      '',
      '📱 <b>آیفون:</b> فایل رو باز کن، از منوی اشتراک «Save to Files» رو بزن، بعد از اپ Files بازش کن و «Add All» رو بزن.',
      '🤖 <b>اندروید:</b> روی فایل بزن و Calendar رو انتخاب کن.',
      '',
      '🔔 هر رویداد آلارم ۷ روز قبل، ۱ روز قبل و صبح تولد داره.',
      '⚠️ این فایل مخصوص اپ <b>Calendar</b> است؛ اپ <b>Reminders</b> آیفون فایل ics رو نمی‌خونه. یادآوری‌های خود بات سر جاشونه.',
    ].join('\n'),
    emptyExport: 'هنوز کسی ثبت نکردی که تقویم بسازم.',
    premiumOnly: '📅 خروجی تقویم گوشی مخصوص Plus و خانواده است.',
  },
  snooze: {
    title: '⏰ یادآوری دوباره',
    prompt: 'کِی یادآوریت کنم؟',
    tomorrow: '⏰ فردا یادآوری کن',
    inDays: '{{count}} روز دیگه یادآوری کن',
    done: '⏰ باشه، یادت میارم — {{when}}.',
    expired: 'این یادآوری دیگه اعتبار نداره. تولد بعدی رو از «🎂 تولدها» ببین 🙂',
    alreadySnoozed: 'این یادآوری قبلاً تنظیم شده.',
  },
  feedback: {
    saved: '<b>ذخیره شد.</b>',
    updated: '<b>به‌روزرسانی شد.</b>',
    deleted: '<b>حذف شد.</b>',
    copied: '<b>کپی شد.</b>',
    done: '<b>انجام شد.</b>',
    success: '<b>موفقیت‌آمیز بود.</b>',
    failed: 'خطایی رخ داد.',
    pleaseWait: 'لطفاً صبر کنید...',
    working: 'در حال انجام کار...',
    retry: 'تلاش مجدد',
    tryAgain: 'دوباره تلاش کنید',
  },
  /** Phase 8 — admin-only `/stats` report. */
  analytics: {
    title: '📊 <b>آمار یادته</b>',
    generated: '🕒 {{date}}',
    users: '👥 کاربران: {{total}} · فعال ۲۴س: {{active24h}} · جدید ۷ روز: {{new7d}}',
    retention: '🔁 نگهداشت: D1 {{d1}} · D7 {{d7}} · D30 {{d30}}',
    people: '🎂 افراد: {{total}} · با سال تولد: {{withYear}}',
    reminders: '⏰ یادآوری ۷ روز: {{sent}} ارسال · {{failed}} خطا · نرخ {{rate}}',
    gifts: '🎁 ویشلیست: {{wishlist}} · هدیه ثبت‌شده: {{gifts}} · بودجه: {{budgets}}',
    features: '📈 <b>استفاده ۳۰ روز</b>',
    featureItem: '• {{label}}: {{count}}',
    noUsage: 'هنوز رویدادی ثبت نشده.',
    disabled: '📊 آمار خاموش است (ANALYTICS_ENABLED=false).',
    notAdmin:
      '⛔ این بخش فقط برای ادمین است.\n\nآیدی تلگرام تو: <code>{{id}}</code>\nاین عدد را در <code>ADMIN_TELEGRAM_IDS</code> بگذار و ربات را یک‌بار ری‌استارت کن.',
    adminYes:
      '✅ ادمین هستی.\n\nآیدی تلگرام: <code>{{id}}</code>\nدسترسی‌ها: <code>/stats</code> · <code>/payments</code>',
    adminNo:
      '⛔ ادمین نیستی.\n\nآیدی تلگرام تو: <code>{{id}}</code>\nاین عدد را در <code>ADMIN_TELEGRAM_IDS</code> بگذار و ربات را ری‌استارت کن.',
    none: '—',
    events: {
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
    },
  },
  health: {
    title: '🩺 <b>وضعیت بات</b>',
    ok: '✅ همه‌چیز درست کار می‌کنه.',
    database: '🗄 پایگاه داده: {{value}}',
    reachable: '✅ در دسترس',
    unreachable: '❌ در دسترس نیست: {{value}}',
    /** Shown instead of the raw reason: driver errors can leak infrastructure details. */
    unreachableShort: '❌ در دسترس نیست',
    reminders: '⏰ یادآورها: {{value}}',
    schedulerUp: '✅ زمان‌بندی فعاله',
    schedulerDown: '❌ زمان‌بندی فعال نیست',
    /** Shown when a probe fails; keeps the user out of the technical detail. */
    degraded: '⚠️ بخشی از بات موقتاً درست کار نمی‌کنه. لطفاً کمی بعد دوباره امتحان کن.',
    /**
     * The database is unreachable, so no birthday can be stored or read. This is
     * deliberately distinct from `degraded`: promising a quick fix here would be
     * a lie, and the user may be about to miss a birthday.
     */
    down: '❌ پایگاه داده در دسترس نیست؛ فعلاً نمی‌تونم تولدها رو ذخیره یا نمایش بدم. کمی بعد دوباره امتحان کن.',
  },
  states: {
    loading: {
      title: '⏳ <b>در حال بارگذاری...</b>',
      subtitle: 'لطفاً چند لحظه صبر کن.',
    },
    empty: {
      title: '📭 <b>موردی پیدا نشد.</b>',
      subtitle: 'با گزینه‌های دیگه دوباره امتحان کن.',
      cta: '➕ افزودن شخص',
    },
    error: {
      title: '⚠️ <b>بارگذاری انجام نشد.</b>',
      subtitle: 'یه مشکلی پیش اومد. دوباره تلاش کن.',
      retry: '🔄 تلاش دوباره',
    },
  },
} as const;

/**
 * Leaf strings of the dictionary, addressed by dot-path (`menu.upcoming`).
 *
 * String lists are excluded on purpose: they carry no placeholders and are read
 * with `tl`, so letting `t` reach them would only produce the key itself.
 */
type NestedPaths<T> = {
  [K in keyof T & string]: T[K] extends readonly string[]
    ? never
    : T[K] extends string
      ? K
      : `${K}.${NestedPaths<T[K]>}`;
}[keyof T & string];

/**
 * Dot-path of every string list in the dictionary, e.g. `presets.name`.
 *
 * Recursive because the lists are not at the root: `presets.name` is a list one
 * level down, and a one-level version of this would type it as `never` and reject
 * every `tl()` call.
 */
type ListPaths<T> = {
  [K in keyof T & string]: T[K] extends readonly string[]
    ? K
    : T[K] extends object
      ? `${K}.${ListPaths<T[K]>}`
      : never;
}[keyof T & string];

/** Dot-path of every leaf string in the dictionary, e.g. `menu.upcoming`. */
export type TranslationKey = NestedPaths<typeof fa>;

/** Dot-path of every list in the dictionary, e.g. `presets.name`. */
export type ListKey = ListPaths<typeof fa>;

export type Dictionary = typeof fa;
export type TranslationParams = Record<string, string | number>;
