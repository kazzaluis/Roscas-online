export type OrderSize = 'chica' | 'mediana' | 'grande';

export type Filling = 'queso con nutela' | 'queso con zarza' | 'tradicional (ate)' | 'custom';

export type PaymentStatus = 'unpaid' | 'paid' | 'anticipo';

export type DeliveryStatus = 'pending' | 'delivered';

export type PaymentMethod = 'efectivo' | 'transferencia';

export type PreparationStatus = 'prepared' | 'not-prepared' | 'in-oven';

export type Order = {
  id: string;
  clientName: string;
  size: OrderSize;
  filling: Filling;
  customFillingNotes?: string;
  deliveryDate: Date;
  deliveryTime: string;
  contactPhone: string;
  initialDeposit: number;
  extraCost: number;
  extraCostNotes?: string;
  totalCost: number;
  paymentStatus: PaymentStatus;
  paymentMethod?: PaymentMethod;
  liquidationPaymentMethod?: PaymentMethod;
  liquidationDate?: Date;
  deliveryStatus: DeliveryStatus;
  preparationStatus: PreparationStatus;
  registrationDate: Date;
  observations?: string;
};

export type DirectSale = {
  id: string;
  size: OrderSize;
  filling: Filling;
  customFillingNotes?: string;
  totalCost: number;
  paymentMethod: PaymentMethod;
  saleDate: Date;
};

export type DashboardRow = Order & {
  isDirectSaleGroup?: boolean;
  directSalesItems?: DirectSale[];
  directSaleDateKey?: string;
  sizeSummaryLabel?: string;
  fillingSummaryLabel?: string;
};

export type AppSettings = {
  prices: Record<OrderSize, number>;
  brandName: string;
  brandSubtitle: string;
  greetingName: string;
  productionDaysAhead: number;
  suggestedDepositPercent: number;
  deliveryTimeSlots: string[];
};
