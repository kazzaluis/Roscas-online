import { z } from 'zod';

export const orderSchema = z.object({
  clientName: z
    .string()
    .trim()
    .min(3, 'El nombre es demasiado corto')
    .max(120, 'El nombre no puede exceder 120 caracteres'),
  size: z.enum(['chica', 'mediana', 'grande']),
  filling: z.enum(['queso con nutela', 'queso con zarza', 'tradicional (ate)', 'custom']),
  customFillingNotes: z
    .string()
    .max(500, 'Las notas del relleno no pueden exceder 500 caracteres')
    .optional(),
  deliveryDate: z.coerce.date({
    errorMap: () => ({ message: 'Por favor, elige una fecha de entrega.' }),
  }),
  deliveryTime: z
    .string()
    .trim()
    .min(1, 'Por favor, elige un horario de entrega.')
    .max(50, 'La hora de recolección no puede exceder 50 caracteres'),
  contactPhone: z
    .string()
    .trim()
    .min(10, 'El número de teléfono es demasiado corto')
    .max(30, 'El número de teléfono no puede exceder 30 caracteres'),
  initialDeposit: z.coerce
    .number()
    .min(0, 'El depósito no puede ser negativo')
    .max(100000, 'El depósito excede el límite permitido'),
  extraCost: z.coerce
    .number()
    .min(0, 'El costo extra no puede ser negativo')
    .max(100000, 'El costo extra excede el límite permitido')
    .default(0),
  extraCostNotes: z
    .string()
    .max(300, 'El detalle del costo extra no puede exceder 300 caracteres')
    .optional(),
  paymentMethod: z.enum(['efectivo', 'transferencia']).optional(),
  observations: z
    .string()
    .max(500, 'Las observaciones no pueden exceder 500 caracteres')
    .optional(),
});

export const directSaleSchema = z.object({
  size: z.enum(['chica', 'mediana', 'grande']),
  filling: z.enum(['queso con nutela', 'queso con zarza', 'tradicional (ate)', 'custom']),
  customFillingNotes: z
    .string()
    .max(500, 'Las notas del relleno no pueden exceder 500 caracteres')
    .optional(),
  paymentMethod: z.enum(['efectivo', 'transferencia']).default('efectivo'),
});

