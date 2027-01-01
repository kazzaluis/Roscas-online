import type { Order } from './definitions';

export type FlavorKey = 'nutela' | 'zarza' | 'tradicional' | 'custom';

export interface FlavorTheme {
  key: FlavorKey;
  label: string;
  shortLabel: string;
  hex: string;
  accentBarClass: string;
  cardBgClass: string;
  cardBorderClass: string;
  badgeClass: string;
  dotClass: string;
  filterActiveClass: string;
  filterIdleClass: string;
  headerStripClass: string;
}

export const FLAVOR_THEMES: Record<FlavorKey, FlavorTheme> = {
  nutela: {
    key: 'nutela',
    label: 'Nutela',
    shortLabel: 'Nutela',
    hex: '#6F3A1E',
    accentBarClass: 'bg-[#6F3A1E]',
    cardBgClass: 'bg-[#FDF6F0] dark:bg-[#2A1A12]',
    cardBorderClass: 'border-[#D9B8A3] dark:border-[#6F3A1E]',
    badgeClass: 'bg-[#6F3A1E] text-white border-[#6F3A1E] hover:bg-[#5A2E17]',
    dotClass: 'bg-[#6F3A1E]',
    filterActiveClass: 'bg-[#6F3A1E] text-white border-[#6F3A1E] shadow-sm',
    filterIdleClass: 'bg-[#FDF6F0] text-[#5A2E17] border-[#D9B8A3] hover:bg-[#F5E6D8]',
    headerStripClass: 'from-[#6F3A1E]/15 via-[#8B4D2B]/10 to-transparent',
  },
  zarza: {
    key: 'zarza',
    label: 'Zarza',
    shortLabel: 'Zarza',
    hex: '#BE123C',
    accentBarClass: 'bg-[#BE123C]',
    cardBgClass: 'bg-[#FFF1F2] dark:bg-[#2E1119]',
    cardBorderClass: 'border-[#FDA4AF] dark:border-[#9F1239]',
    badgeClass: 'bg-[#BE123C] text-white border-[#BE123C] hover:bg-[#9F1239]',
    dotClass: 'bg-[#BE123C]',
    filterActiveClass: 'bg-[#BE123C] text-white border-[#BE123C] shadow-sm',
    filterIdleClass: 'bg-[#FFF1F2] text-[#9F1239] border-[#FDA4AF] hover:bg-[#FFE4E6]',
    headerStripClass: 'from-[#BE123C]/15 via-[#E11D48]/10 to-transparent',
  },
  tradicional: {
    key: 'tradicional',
    label: 'Tradicional (Ate)',
    shortLabel: 'Tradicional / Ate',
    hex: '#15803D',
    accentBarClass: 'bg-[#15803D]',
    cardBgClass: 'bg-[#F0FDF4] dark:bg-[#0F291A]',
    cardBorderClass: 'border-[#86EFAC] dark:border-[#166534]',
    badgeClass: 'bg-[#15803D] text-white border-[#15803D] hover:bg-[#166534]',
    dotClass: 'bg-[#15803D]',
    filterActiveClass: 'bg-[#15803D] text-white border-[#15803D] shadow-sm',
    filterIdleClass: 'bg-[#F0FDF4] text-[#166534] border-[#86EFAC] hover:bg-[#DCFCE7]',
    headerStripClass: 'from-[#15803D]/15 via-[#16A34A]/10 to-transparent',
  },
  custom: {
    key: 'custom',
    label: 'Personalizado',
    shortLabel: 'Otro Personalizado',
    hex: '#6D28D9',
    accentBarClass: 'bg-[#6D28D9]',
    cardBgClass: 'bg-[#F5F3FF] dark:bg-[#1E1433]',
    cardBorderClass: 'border-[#C4B5FD] dark:border-[#5B21B6]',
    badgeClass: 'bg-[#6D28D9] text-white border-[#6D28D9] hover:bg-[#5B21B6]',
    dotClass: 'bg-[#6D28D9]',
    filterActiveClass: 'bg-[#6D28D9] text-white border-[#6D28D9] shadow-sm',
    filterIdleClass: 'bg-[#F5F3FF] text-[#5B21B6] border-[#C4B5FD] hover:bg-[#EDE9FE]',
    headerStripClass: 'from-[#6D28D9]/15 via-[#7C3AED]/10 to-transparent',
  },
};

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Detects matching flavor keys from an order's filling and custom filling notes.
 * Recognizes:
 * - "nutela" / "nutella" -> 'nutela' (brown)
 * - "zarza" (including "zarzamora") -> 'zarza' (red)
 * - "tradicional" or "ate" (as a whole word, so "chocolate" does NOT match "ate") -> 'tradicional' (green)
 */
export function detectOrderFlavors(order: Pick<Order, 'filling' | 'customFillingNotes'>): FlavorKey[] {
  if (order.filling === 'queso con nutela') {
    return ['nutela'];
  }
  if (order.filling === 'queso con zarza') {
    return ['zarza'];
  }
  if (order.filling === 'tradicional (ate)') {
    return ['tradicional'];
  }

  const text = normalizeText(order.customFillingNotes || '');
  const detected: FlavorKey[] = [];

  if (/\bnutell?a\b/.test(text) || text.includes('nutela') || text.includes('nutella')) {
    detected.push('nutela');
  }
  if (text.includes('zarza')) {
    detected.push('zarza');
  }
  // Match "tradicional" anywhere or standalone "ate" (avoids false positives like "chocolate", "caliente", "mate")
  if (text.includes('tradicional') || /\bate\b/.test(text)) {
    detected.push('tradicional');
  }

  if (detected.length === 0) {
    return ['custom'];
  }
  return detected;
}

export function getPrimaryFlavorTheme(order: Pick<Order, 'filling' | 'customFillingNotes'>): FlavorTheme {
  const flavors = detectOrderFlavors(order);
  return FLAVOR_THEMES[flavors[0]];
}
