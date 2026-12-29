// How this copy was started, so that a hint can be typed as it is shown. npx leaves no `xona` command behind.
export const NPX = 'npx github:humblebek/aiagents';
export const command = process.env.npm_command === 'exec' ? NPX : 'xona';
const usage = command === 'xona' ? '' : `xona = ${command}\n\n`;

const TEXT = {
  en: {
    hello: 'Welcome to Xona, a live building for your AI agents.',
    found: 'Projects you have used with Claude Code:',
    none: 'No projects found yet. Each project opens its own floor the first time you use Claude Code in it.',
    agents: (n) => `${n} agent${n === 1 ? '' : 's'}`,
    pick: 'Enter: add the marked ones. Numbers (1 3 4): add only those. A folder path: add another project. 0: none.',
    pickNone: 'Enter: go on. A folder path: add a project.',
    noFolder: (p) => `No such folder: ${p}`,
    noNumber: 'Use the numbers from the list.',
    added: (names) => `Floors: ${names}`,
    ask: 'Connect Claude Code now? It installs a small plugin that tells Xona which agent is working. Prompts, code and commands are never sent, and nothing leaves this computer. [Y/n] ',
    connecting: 'Connecting Claude Code…',
    connected: 'Claude Code is connected. Sessions that are already open need a restart.',
    updated: 'The Claude Code plugin was updated. Restart open sessions.',
    noClaude: 'The claude command was not found. Install Claude Code, then run:' + ` ${command} setup`,
    failed: 'Could not connect Claude Code by itself. Run these two commands:',
    later: 'Not connected. To do it later:' + ` ${command} setup`,
    open: (url) => `Xona is open: ${url}`,
    already: (url) => `Xona is already open: ${url}`,
    restart: 'Restart it to see the new projects.',
    stop: 'Keep this window open. Ctrl+C closes Xona.',
    missing: (p) => `Skipped, not found: ${p}`,
    busy: (port) => `Port ${port} is busy. Try --port ${port + 1}.`,
    removed: (dir) => `Claude Code is disconnected. Your history and settings are still in ${dir}; delete that folder if you do not need them.`,
    removeFailed: 'Claude Code did not remove the plugin. Run this:',
    help: `${usage}xona                    open Xona (the first time it asks what to show)
xona setup              choose projects and connect Claude Code again
xona demo               look around with fictional agents
xona remove             disconnect Claude Code

--project <path>        add a project (can be repeated)
--port <number>         use this port (4777 unless it is busy)
--no-open               do not open the browser
--yes                   accept the suggested answers in setup`,
  },
  uz: {
    hello: 'Xonaga xush kelibsiz! Bu AI agentlaringiz ishlaydigan jonli bino.',
    found: 'Claude Code bilan ishlagan loyihalaringiz:',
    none: 'Hali loyiha topilmadi. Claude Code’ni loyihada birinchi marta ishlatganingizda uning qavati o‘zi ochiladi.',
    agents: (n) => `${n} ta agent`,
    pick: 'Enter: belgilanganlar qo‘shiladi. Raqamlar (1 3 4): faqat o‘shalar. Papka yo‘li: boshqa loyiha qo‘shish. 0: hech qaysi.',
    pickNone: 'Enter: davom etish. Papka yo‘li: loyiha qo‘shish.',
    noFolder: (p) => `Bunday papka yo‘q: ${p}`,
    noNumber: 'Ro‘yxatdagi raqamlardan yozing.',
    added: (names) => `Qavatlar: ${names}`,
    ask: 'Claude Code hozir ulansinmi? Qaysi agent ishlayotganini Xonaga aytib turadigan kichik plagin o‘rnatiladi. Prompt, kod va buyruqlar yuborilmaydi, hech narsa shu kompyuterdan chiqmaydi. [Y/n] ',
    connecting: 'Claude Code ulanmoqda…',
    connected: 'Claude Code ulandi. Ochiq turgan sessiyalarni qayta oching.',
    updated: 'Claude Code plagini yangilandi. Ochiq sessiyalarni qayta oching.',
    noClaude: 'claude buyrug‘i topilmadi. Claude Code’ni o‘rnating, keyin yozing:' + ` ${command} setup`,
    failed: 'Claude Code’ni avtomatik ulab bo‘lmadi. Shu ikki buyruqni bajaring:',
    later: 'Ulanmadi. Keyinroq ulash uchun:' + ` ${command} setup`,
    open: (url) => `Xona ochildi: ${url}`,
    already: (url) => `Xona allaqachon ochiq: ${url}`,
    restart: 'Yangi loyihalar ko‘rinishi uchun uni qayta ishga tushiring.',
    stop: 'Bu oynani yopmang. Xonani yopish: Ctrl+C.',
    missing: (p) => `Topilmadi, o‘tkazib yuborildi: ${p}`,
    busy: (port) => `${port}-port band. Boshqasini sinang: --port ${port + 1}`,
    removed: (dir) => `Claude Code uzildi. Tarix va sozlamalaringiz ${dir} papkasida qoldi, kerak bo‘lmasa o‘chirib tashlang.`,
    removeFailed: 'Claude Code plaginni olib tashlamadi. Shu buyruqni bajaring:',
    help: `${usage}xona                    Xonani ochish (birinchi marta nimani ko‘rsatishni so‘raydi)
xona setup              loyihalarni qayta tanlash va Claude Code’ni ulash
xona demo               o‘ylab topilgan agentlar bilan ko‘rib chiqish
xona remove             Claude Code’ni uzish

--project <yo‘l>        loyiha qo‘shish (bir necha marta yozish mumkin)
--port <raqam>          shu portda ochish (odatda 4777)
--no-open               brauzerni ochmaslik
--yes                   setup taklif qilgan javoblarni qabul qilish`,
  },
};

const { locale, timeZone } = Intl.DateTimeFormat().resolvedOptions();
const lang = process.env.XONA_LANG ?? (locale.startsWith('uz') || ['Asia/Tashkent', 'Asia/Samarkand'].includes(timeZone) ? 'uz' : 'en');
export const t = TEXT[lang] ?? TEXT.en;
