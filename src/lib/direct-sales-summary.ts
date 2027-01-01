import type { DirectSale, Filling, OrderSize } from './definitions';
import { detectOrderFlavors, FLAVOR_THEMES, type FlavorKey } from './flavor-utils';

export interface DirectSalesSummary {
  count: number;
  sizeCounts: Record<OrderSize, number>;
  sizeLabel: string;
  fillingCounts: Record<FlavorKey, number>;
  fillingLabel: string;
  flavorsPresent: FlavorKey[];
  totalRevenue: number;
  cashRevenue: number;
  transferRevenue: number;
}

const SIZE_LABELS: Record<OrderSize, string> = {
  chica: 'Chica',
  mediana: 'Mediana',
  grande: 'Grande',
};

export function summarizeDirectSales(sales: DirectSale[]): DirectSalesSummary {
  const sizeCounts: Record<OrderSize, number> = { chica: 0, mediana: 0, grande: 0 };
  const fillingCounts: Record<FlavorKey, number> = {
    nutela: 0,
    zarza: 0,
    tradicional: 0,
    custom: 0,
  };

  let totalRevenue = 0;
  let cashRevenue = 0;
  let transferRevenue = 0;

  sales.forEach((sale) => {
    sizeCounts[sale.size] = (sizeCounts[sale.size] || 0) + 1;
    totalRevenue += sale.totalCost;
    if (sale.paymentMethod === 'transferencia') {
      transferRevenue += sale.totalCost;
    } else {
      cashRevenue += sale.totalCost;
    }

    const flavors = detectOrderFlavors({
      filling: sale.filling as Filling,
      customFillingNotes: sale.customFillingNotes,
    });
    const primary = flavors[0] || 'custom';
    fillingCounts[primary] = (fillingCounts[primary] || 0) + 1;
  });

  const sizeParts = (['chica', 'mediana', 'grande'] as OrderSize[])
    .filter((sz) => sizeCounts[sz] > 0)
    .map((sz) => `${sizeCounts[sz]} ${SIZE_LABELS[sz]}`);

  const flavorsPresent = (['nutela', 'zarza', 'tradicional', 'custom'] as FlavorKey[]).filter(
    (key) => fillingCounts[key] > 0
  );

  const fillingParts = flavorsPresent.map(
    (key) => `${fillingCounts[key]} ${FLAVOR_THEMES[key].shortLabel}`
  );

  return {
    count: sales.length,
    sizeCounts,
    sizeLabel: sizeParts.join(' · '),
    fillingCounts,
    fillingLabel: fillingParts.join(' · '),
    flavorsPresent,
    totalRevenue,
    cashRevenue,
    transferRevenue,
  };
}
