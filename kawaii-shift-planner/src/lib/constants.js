export const STORAGE_KEY = 'kawaii_shift_planner_pwa_v1';

export const builtinWallpapers = [
  'https://images.unsplash.com/photo-1506744038136-46273834b3fb?q=80&w=1600&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1511300636408-a63a89df3482?q=80&w=1600&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1513151233558-d860c5398176?q=80&w=1600&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1515405295579-ba7b45403062?q=80&w=1600&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1511988617509-a57c8a288659?q=80&w=1600&auto=format&fit=crop',
];

export const themePresets = {
  sky: {
    name: 'Sky Milk',
    primary: '#8BC6FF',
    secondary: '#EAF6FF',
    accent: '#4E9EFA',
    text: '#20334C',
    surface: 'rgba(255,255,255,0.80)',
    border: 'rgba(102, 166, 255, 0.18)',
  },
  sakura: {
    name: 'Sakura Cream',
    primary: '#FFC9DD',
    secondary: '#FFF1F6',
    accent: '#FF7CAC',
    text: '#553140',
    surface: 'rgba(255,255,255,0.82)',
    border: 'rgba(255, 124, 172, 0.18)',
  },
  butter: {
    name: 'Butter Soft',
    primary: '#FFE58C',
    secondary: '#FFF8DC',
    accent: '#E1B300',
    text: '#574818',
    surface: 'rgba(255,255,255,0.82)',
    border: 'rgba(225, 179, 0, 0.16)',
  },
  lavender: {
    name: 'Lavender Dream',
    primary: '#D9CAFF',
    secondary: '#F4F0FF',
    accent: '#9B7BFF',
    text: '#43365A',
    surface: 'rgba(255,255,255,0.82)',
    border: 'rgba(155, 123, 255, 0.16)',
  },
  sage: {
    name: 'Sage Matcha',
    primary: '#CAE9C7',
    secondary: '#F2FBF1',
    accent: '#6AB16B',
    text: '#325338',
    surface: 'rgba(255,255,255,0.82)',
    border: 'rgba(106, 177, 107, 0.16)',
  },
};

export const cuteQuotes = [
  '今天也在认真发光呀 ✨',
  '慢一点也没关系，你已经很棒啦 🌷',
  '记得休息，效率和温柔都很重要 ☁️',
  '每一次打卡，都是给未来的自己加分 🎀',
  '有条理地生活，也是一种可爱的能力呀 🫧',
  'Keep going, pretty planner. You are doing well 💗',
];

export const initialState = {
  shifts: [],
  tasks: [],
  reminders: [],
  settings: {
    hourlyRate: 18,
    overtimeMultiplier: 1.5,
    overtimeThresholdHoursPerDay: 8,
    currency: 'CAD',
    darkMode: false,
    theme: 'sky',
    wallpaper: builtinWallpapers[0],
    customWallpaper: '',
    wallpaperOverlay: 0.2,
    rounded: 24,
    defaultBreakMinutes: 30,
    paidBreak: false,
    weeklyGoalHours: 30,
    weekendMultiplier: 1,
    holidayMultiplier: 1,
    enableNotifications: false,
    locale: 'en-CA',
    branchRates: {
      'Vancouver Branch': 18,
      'Richmond Branch': 18,
    },
  },
  history: [],
};
