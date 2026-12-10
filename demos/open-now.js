// Open/closed text on Malaysia time. hours[getDay()] is null or [openMin, closeMin].

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Malaysia wall-clock time, read with local getters (the businesses are in Selangor). */
export const myNow = (nowMs = Date.now()) => new Date(nowMs + (480 + new Date().getTimezoneOffset()) * 60000);

/** 450 -> "7.30am", 1080 -> "6pm", 720 -> "12pm". */
export function fmtTime(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  const h12 = h % 12 || 12;
  return `${h12}${m ? `.${String(m).padStart(2, '0')}` : ''}${h < 12 ? 'am' : 'pm'}`;
}

const key = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function openStatus(hours, now, holidays = []) {
  const todayHours = holidays.includes(key(now)) ? null : hours[now.getDay()];
  const min = now.getHours() * 60 + now.getMinutes();
  if (todayHours) {
    const [o, c] = todayHours;
    if (min >= o && min < c) return { open: true, text: `Open now · closes ${fmtTime(c)}` };
    if (min < o) return { open: false, text: `Closed now · opens today ${fmtTime(o)}` };
  }
  const lead = todayHours ? 'Closed now' : 'Closed today';
  for (let i = 1; i <= 7; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    const h = holidays.includes(key(d)) ? null : hours[d.getDay()];
    if (h) {
      const when = i === 1 ? 'tomorrow' : DAYS[d.getDay()];
      return { open: false, text: `${lead} · opens ${when} ${fmtTime(h[0])}` };
    }
  }
  return { open: false, text: lead };
}
