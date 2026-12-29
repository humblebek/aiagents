const T = {
  uz: {
    building: 'Bino', agents: 'Agentlar', schedule: 'Jadval', history: 'Tarix',
    lead: 'Usta', leadRole: 'Asosiy sessiya', common: 'Umumiy', all: 'Butun bino', floor: (n) => `${n}-qavat`, demo: 'Demo',
    needs: 'Sizni kutyapti', log: 'Hozirgina', offline: 'Server bilan aloqa yo‘q, qayta ulanmoqda',
    summary: (n, r) => (n ? `${n} ta agent ${r} ta xonada ishlayapti` : 'Hozir hamma dam olyapti'),
    empty: 'Hali loyiha xonasi yo‘q', emptyText: 'Claude Code ulangach, har bir loyiha birinchi sessiyada o‘z qavatini ochadi. Ulash yo‘li:',
    no3d: 'Bu brauzerda 3D ko‘rinish ochilmadi. Agentlar holati yon panelda ko‘rinadi.',
    zoomIn: 'Yaqinlashtirish', zoomOut: 'Uzoqlashtirish', fit: 'Ekranga sig‘dirish', close: 'Yopish', flip: 'Beyjikni aylantirish', prev: 'Oldingi hafta', next: 'Keyingi hafta',
    idle: 'Dam olyapti', thinking: 'O‘ylayapti', done: 'Tugatdi', waiting: 'Sizni kutyapti', working: 'Ishlayapti',
    read: 'O‘qiyapti', write: 'Yozyapti', run: 'Ishga tushirdi', search: 'Qidiryapti', web: 'Internetda', delegate: 'Topshirdi', skill: 'Ko‘nikma', tool: 'Asbob', ask: 'Savol berdi',
    'n.read': 'o‘qish', 'n.write': 'yozish', 'n.run': 'buyruq', 'n.search': 'qidiruv', 'n.web': 'internet', 'n.delegate': 'topshirish', 'n.skill': 'ko‘nikma', 'n.tool': 'asbob', 'n.ask': 'savol',
    'session.start': 'ishga keldi', 'session.end': 'ishni yakunladi', 'turn.start': 'yangi topshiriq oldi', 'turn.end': 'topshiriqni tugatdi', 'turn.fail': 'xato bilan to‘xtadi',
    'agent.start': 'ishga tushdi', 'agent.stop': 'ishini topshirdi', 'needs.input': 'sizdan javob kutyapti', 'tool.fail': 'xatoga uchradi',
    about: 'Ma’lumot', noAbout: 'Bu agent faylida tavsif yo‘q.', leadAbout: 'Siz bilan gaplashadigan asosiy sessiya. Ishni bo‘lib, yordamchilarga topshiradi.',
    room: 'Xona', scope: 'Turi', own: 'Loyihaga maxsus', shared: 'Hamma loyihalar uchun', model: 'Model', inherit: 'Sessiyaniki', tools: 'Asboblari', allTools: 'Hammasi',
    jobs: 'Bajargan ishi', time: 'Ishlagan vaqti', lastSeen: 'Oxirgi ishi', nextJob: 'Keyingi ishi', never: 'Hali yo‘q',
    now: 'Hozir', untitled: 'Nomsiz topshiriq', leadTask: 'Suhbatdagi topshiriq', scheduled: 'Jadval bo‘yicha', errors: (n) => `${n} ta xato`, stopped: 'To‘xtatilgan', failed: 'Xato', ok: 'Bajarildi', touched: 'Nimalar bilan ishladi',
    noRuns: 'Hali ish tarixi yo‘q. Agent birinchi ishini tugatgach shu yerda ko‘rinadi.', noPlans: 'Hali reja yo‘q.',
    plan: 'Vaqt belgilash', edit: 'O‘zgartirish', planTitle: 'Agentga vaqt belgilash', who: 'Agent', project: 'Loyiha', title: 'Nomi', titleHint: 'Masalan: Ertalabki tekshiruv', task: 'Topshiriq', taskHint: 'Agent aynan nima qilishi kerak?',
    at: 'Soat', repeat: 'Takrorlash', weekly: 'Har hafta', once: 'Bir marta', date: 'Sana', days: 'Kunlar', enabled: 'Yoqilgan', off: 'O‘chirilgan', save: 'Saqlash', remove: 'O‘chirish', runNow: 'Hozir ishga tushirish', running: 'Ishlayapti',
    planNote: 'Vaqti kelganda Xona shu loyihada Claude Code’ni ishga tushiradi va hisobingiz limitidan foydalanadi. Odatda so‘ramasdan bajariladigan amallar (sandbox yoqilgan bo‘lsa, terminal buyruqlari ham) shu yerda ham bajariladi, ruxsat so‘raydiganlari rad etiladi. Xona ochiq turishi kerak.',
    demoNote: 'Demoda haqiqiy agent ishga tushmaydi, faqat ekranda ko‘rsatiladi.',
    upcoming: 'Yaqin ishlar', lastResult: 'Oxirgi natija', today: 'Bugun', tomorrow: 'Ertaga', yesterday: 'Kecha',
    search_: 'Agent qidirish', everyRoom: 'Hamma xonalar', everyStatus: 'Hamma holatlar', busy: 'Ishlayotganlar', resting: 'Dam olayotganlar', found: (n) => `${n} ta agent`, nobody: 'Bunday agent topilmadi.',
    perDay: 'Kunlik ishlar', perDayHint: 'Oxirgi 14 kun', good: 'Bajarildi', bad: 'Xato bilan tugadi', recent: 'Oxirgi ishlar', h: 'soat', m: 'daq', s: 'son',
    wd: ['Yak', 'Dush', 'Sesh', 'Chor', 'Pay', 'Jum', 'Shan'], mon: ['yan', 'fev', 'mar', 'apr', 'may', 'iyun', 'iyul', 'avg', 'sen', 'okt', 'noy', 'dek'],
  },
  en: {
    building: 'Building', agents: 'Agents', schedule: 'Schedule', history: 'History',
    lead: 'Lead', leadRole: 'Main session', common: 'Shared', all: 'Whole building', floor: (n) => `Floor ${n}`, demo: 'Demo',
    needs: 'Waiting for you', log: 'Just now', offline: 'Lost the server, reconnecting',
    summary: (n, r) => (n ? `${n} agent${n > 1 ? 's' : ''} working in ${r} room${r > 1 ? 's' : ''}` : 'Everyone is resting'),
    empty: 'No project rooms yet', emptyText: 'Once Claude Code is connected, each project opens its floor on its first session. See how:',
    no3d: 'The 3D view could not start in this browser. Agent status is in the side panel.',
    zoomIn: 'Zoom in', zoomOut: 'Zoom out', fit: 'Fit to view', close: 'Close', flip: 'Flip the badge', prev: 'Previous week', next: 'Next week',
    idle: 'Resting', thinking: 'Thinking', done: 'Finished', waiting: 'Waiting for you', working: 'Working',
    read: 'Reading', write: 'Writing', run: 'Running', search: 'Searching', web: 'On the web', delegate: 'Delegated', skill: 'Skill', tool: 'Tool', ask: 'Asked a question',
    'n.read': 'read', 'n.write': 'write', 'n.run': 'command', 'n.search': 'search', 'n.web': 'web', 'n.delegate': 'delegate', 'n.skill': 'skill', 'n.tool': 'tool', 'n.ask': 'question',
    'session.start': 'came to work', 'session.end': 'left work', 'turn.start': 'got a new task', 'turn.end': 'finished the task', 'turn.fail': 'stopped with an error',
    'agent.start': 'started', 'agent.stop': 'handed in the work', 'needs.input': 'needs your answer', 'tool.fail': 'hit an error',
    about: 'About', noAbout: 'This agent’s file has no description.', leadAbout: 'The main session you talk to. It splits the work and hands it to helpers.',
    room: 'Room', scope: 'Type', own: 'This project only', shared: 'All projects', model: 'Model', inherit: 'Same as session', tools: 'Tools', allTools: 'All',
    jobs: 'Jobs done', time: 'Time worked', lastSeen: 'Last job', nextJob: 'Next job', never: 'None yet',
    now: 'Now', untitled: 'Untitled task', leadTask: 'Task from the chat', scheduled: 'Scheduled', errors: (n) => `${n} error${n > 1 ? 's' : ''}`, stopped: 'Stopped', failed: 'Failed', ok: 'Done', touched: 'What it worked with',
    noRuns: 'No history yet. It appears after the agent finishes its first job.', noPlans: 'Nothing planned yet.',
    plan: 'Schedule a job', edit: 'Edit', planTitle: 'Schedule a job', who: 'Agent', project: 'Project', title: 'Name', titleHint: 'For example: Morning check', task: 'Task', taskHint: 'What exactly should the agent do?',
    at: 'Time', repeat: 'Repeat', weekly: 'Every week', once: 'Once', date: 'Date', days: 'Days', enabled: 'On', off: 'Off', save: 'Save', remove: 'Delete', runNow: 'Run now', running: 'Running',
    planNote: 'At this time Xona starts Claude Code in the project, using your account’s limits. Anything that normally runs without asking (with the sandbox on, shell commands too) runs here as well; anything that would ask is refused. Xona has to be open.',
    demoNote: 'In the demo no real agent starts; the run is only shown on screen.',
    upcoming: 'Coming up', lastResult: 'Last result', today: 'Today', tomorrow: 'Tomorrow', yesterday: 'Yesterday',
    search_: 'Find an agent', everyRoom: 'All rooms', everyStatus: 'Any status', busy: 'Working', resting: 'Resting', found: (n) => `${n} agent${n === 1 ? '' : 's'}`, nobody: 'No such agent.',
    perDay: 'Jobs per day', perDayHint: 'Last 14 days', good: 'Done', bad: 'Ended with an error', recent: 'Recent jobs', h: 'h', m: 'min', s: 's',
    wd: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], mon: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  },
};
const saved = localStorage.getItem('xona.lang');
const uzbek = navigator.language.startsWith('uz') || ['Asia/Tashkent', 'Asia/Samarkand'].includes(Intl.DateTimeFormat().resolvedOptions().timeZone);
export let lang = saved in T ? saved : uzbek ? 'uz' : 'en';
export const t = (key, ...args) => { const v = T[lang][key]; return typeof v === 'function' ? v(...args) : v ?? key; };
export function toggleLang() { lang = lang === 'uz' ? 'en' : 'uz'; localStorage.setItem('xona.lang', lang); }
export const agentName = (a) => (a.name === 'lead' ? t('lead') : a.name);
export const roomName = (r) => (r.key === 'common' ? t('common') : r.name);
export const doing = (a) => (a.status === 'working' && a.tool ? [t(a.tool.kind), a.tool.label].filter(Boolean).join(' · ') : t(a.status));

export const clock = (ts) => new Date(ts).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
export const shortDate = (ts) => { const d = new Date(ts); return lang === 'uz' ? `${d.getDate()}-${t('mon')[d.getMonth()]}` : `${d.getDate()} ${t('mon')[d.getMonth()]}`; };
export function dayName(ts) {
  const days = Math.round((new Date(ts).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86_400_000);
  return days === 0 ? t('today') : days === 1 ? t('tomorrow') : days === -1 ? t('yesterday') : `${t('wd')[new Date(ts).getDay()]}, ${shortDate(ts)}`;
}
export function span(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s} ${t('s')}`;
  const m = Math.round(s / 60);
  return m < 60 ? `${m} ${t('m')}` : `${Math.floor(m / 60)} ${t('h')} ${m % 60 ? `${m % 60} ${t('m')}` : ''}`.trim();
}
