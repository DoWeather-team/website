// Language-free demo data for the phone preview in "Consigli, non numeri.":
// one entry per hero demo condition. Words live in i18n under `phone.wx`.
// Shared by Phone.astro (server render, sunny default) and phone-wx.ts (live swaps).

export type Wx = 'sunny' | 'cloudy' | 'rain' | 'snow' | 'storm';
export const WX: Wx[] = ['sunny', 'cloudy', 'rain', 'snow', 'storm'];

export type Hour = { i: string; c: number; wet?: boolean };
export type PhoneWx = {
  temp: number;
  icon: string; // main illustration (the sun turns into the moon at night, in CSS)
  ind: [string, string, string]; // indicator icons, same order as the i18n labels
  hours: Hour[]; // 14:00 to 19:00
};

export const HOURS = ['14', '15', '16', '17', '18', '19'];

export const PHONE_WX: Record<Wx, PhoneWx> = {
  sunny: {
    temp: 23,
    icon: 'sun',
    ind: ['bike', 'sun', 'plant-2'],
    hours: [{ i: 'sun', c: 23 }, { i: 'sun', c: 24 }, { i: 'sun', c: 24 }, { i: 'sun', c: 23 }, { i: 'sun', c: 21 }, { i: 'sun', c: 19 }],
  },
  cloudy: {
    temp: 19,
    icon: 'cloud',
    ind: ['bike', 'camera', 'plant-2'],
    hours: [{ i: 'cloud', c: 19 }, { i: 'cloud', c: 20 }, { i: 'cloud', c: 20 }, { i: 'cloud', c: 19 }, { i: 'cloud-rain', c: 17, wet: true }, { i: 'cloud-rain', c: 16, wet: true }],
  },
  rain: {
    temp: 14,
    icon: 'cloud-rain',
    ind: ['bike', 'umbrella', 'road'],
    hours: [{ i: 'cloud-rain', c: 14, wet: true }, { i: 'cloud-rain', c: 14, wet: true }, { i: 'cloud', c: 15 }, { i: 'cloud', c: 16 }, { i: 'sun', c: 16 }, { i: 'sun', c: 15 }],
  },
  snow: {
    temp: -1,
    icon: 'cloud-snow',
    ind: ['road', 'car', 'snowflake'],
    hours: [{ i: 'cloud-snow', c: 0, wet: true }, { i: 'cloud-snow', c: 0, wet: true }, { i: 'cloud-snow', c: -1, wet: true }, { i: 'cloud-snow', c: -1, wet: true }, { i: 'cloud', c: -2 }, { i: 'cloud', c: -3 }],
  },
  storm: {
    temp: 18,
    icon: 'cloud-storm',
    ind: ['bike', 'bolt', 'wind'],
    hours: [{ i: 'cloud-storm', c: 18, wet: true }, { i: 'cloud-storm', c: 17, wet: true }, { i: 'cloud-rain', c: 17, wet: true }, { i: 'cloud', c: 18 }, { i: 'cloud', c: 18 }, { i: 'cloud', c: 17 }],
  },
};

// Every icon the hours strip and the indicators can show (rendered once into a <template>).
export const PHONE_ICONS = [...new Set(WX.flatMap((w) => [...PHONE_WX[w].ind, ...PHONE_WX[w].hours.map((h) => h.i)]))];

// Typographic minus for negative temperatures.
export const deg = (n: number) => (n < 0 ? `−${-n}` : `${n}`);
