'use client';

import { useMemo, useState } from 'react';
import { addDays, format, isSameDay, startOfToday } from 'date-fns';
import { es } from 'date-fns/locale';
import {
  AlertTriangle,
  Cake,
  CalendarDays,
  CheckCircle2,
  ChefHat,
  Clock,
  CookingPot,
  LayoutGrid,
  Sparkles,
  User,
} from 'lucide-react';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { updateOrderStatus } from '@/lib/data';
import { useToast } from '@/hooks/use-toast';
import type { Order, OrderSize, PreparationStatus } from '@/lib/definitions';
import {
  detectOrderFlavors,
  FLAVOR_THEMES,
  type FlavorKey,
} from '@/lib/flavor-utils';

interface ProductionReportDialogProps {
  orders: Order[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  daysAhead?: number;
}

type GroupMode = 'date' | 'flavor';

const FLAVOR_ORDER: FlavorKey[] = ['nutela', 'zarza', 'tradicional', 'custom'];

const SIZE_BADGE_STYLES: Record<OrderSize, string> = {
  chica: 'bg-sky-100 text-sky-900 border-sky-300',
  mediana: 'bg-amber-100 text-amber-900 border-amber-300',
  grande: 'bg-slate-900 text-white border-slate-900',
};

const getCardGradientBarStyle = (flavors: FlavorKey[]): React.CSSProperties => {
  if (flavors.length === 1) {
    return { backgroundColor: FLAVOR_THEMES[flavors[0]].hex };
  }
  const stops = flavors.map((key, idx) => {
    const start = (idx / flavors.length) * 100;
    const end = ((idx + 1) / flavors.length) * 100;
    return `${FLAVOR_THEMES[key].hex} ${start}%, ${FLAVOR_THEMES[key].hex} ${end}%`;
  });
  return { backgroundImage: `linear-gradient(180deg, ${stops.join(', ')})` };
};

export function ProductionReportDialog({
  orders,
  open,
  onOpenChange,
  daysAhead = 2,
}: ProductionReportDialogProps) {
  const [selectedFlavor, setSelectedFlavor] = useState<FlavorKey | 'all'>('all');
  const [selectedSize, setSelectedSize] = useState<OrderSize | 'all'>('all');
  const [groupMode, setGroupMode] = useState<GroupMode>('date');
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const { toast } = useToast();

  const today = startOfToday();
  const safeDaysAhead = Math.max(1, Math.floor(daysAhead));
  const cutoffDate = addDays(today, safeDaysAhead);

  const rangeLabel =
    safeDaysAhead === 1
      ? 'Atrasados y Hoy'
      : safeDaysAhead === 2
      ? 'Atrasados, Hoy y Mañana'
      : `Atrasados + próximos ${safeDaysAhead} días`;

  const upcomingOrders = useMemo(() => {
    return orders
      .filter(
        (order) =>
          order.preparationStatus !== 'prepared' &&
          order.deliveryStatus !== 'delivered' &&
          new Date(order.deliveryDate) < cutoffDate
      )
      .sort(
        (a, b) =>
          new Date(a.deliveryDate).getTime() - new Date(b.deliveryDate).getTime()
      );
  }, [orders, cutoffDate]);

  const stats = useMemo(() => {
    const sizeCounts: Record<OrderSize, number> = { chica: 0, mediana: 0, grande: 0 };
    const flavorCounts: Record<FlavorKey, number> = {
      nutela: 0,
      zarza: 0,
      tradicional: 0,
      custom: 0,
    };
    let delayedCount = 0;
    let inOvenCount = 0;
    let notPreparedCount = 0;
    let extraCostCount = 0;
    let extraCostSum = 0;

    upcomingOrders.forEach((order) => {
      sizeCounts[order.size] = (sizeCounts[order.size] || 0) + 1;
      const flavors = detectOrderFlavors(order);
      // Count primary flavor in stacked bar, and also tally each detected flavor for filters
      flavorCounts[flavors[0]] += 1;

      if (new Date(order.deliveryDate) < today) {
        delayedCount += 1;
      }
      if (order.preparationStatus === 'in-oven') {
        inOvenCount += 1;
      } else {
        notPreparedCount += 1;
      }
      if (order.extraCost > 0) {
        extraCostCount += 1;
        extraCostSum += order.extraCost;
      }
    });

    const filterCounts: Record<FlavorKey, number> = {
      nutela: 0,
      zarza: 0,
      tradicional: 0,
      custom: 0,
    };
    upcomingOrders.forEach((order) => {
      detectOrderFlavors(order).forEach((f) => {
        filterCounts[f] += 1;
      });
    });

    return {
      sizeCounts,
      flavorCounts,
      filterCounts,
      delayedCount,
      inOvenCount,
      notPreparedCount,
      extraCostCount,
      extraCostSum,
    };
  }, [upcomingOrders, today]);

  const filteredOrders = useMemo(() => {
    return upcomingOrders.filter((order) => {
      const matchesSize = selectedSize === 'all' || order.size === selectedSize;
      const flavors = detectOrderFlavors(order);
      const matchesFlavor =
        selectedFlavor === 'all' || flavors.includes(selectedFlavor);
      return matchesSize && matchesFlavor;
    });
  }, [upcomingOrders, selectedFlavor, selectedSize]);

  const groupedByDate = useMemo(() => {
    const delayed: Order[] = [];
    const todayOrders: Order[] = [];
    const tomorrowOrders: Order[] = [];
    const futureMap = new Map<string, { label: string; orders: Order[] }>();
    const tomorrow = addDays(today, 1);

    filteredOrders.forEach((order) => {
      const d = new Date(order.deliveryDate);
      if (d < today) {
        delayed.push(order);
      } else if (isSameDay(d, today)) {
        todayOrders.push(order);
      } else if (isSameDay(d, tomorrow)) {
        tomorrowOrders.push(order);
      } else {
        const key = format(d, 'yyyy-MM-dd');
        if (!futureMap.has(key)) {
          futureMap.set(key, {
            label: format(d, "EEEE d 'de' MMMM", { locale: es }),
            orders: [],
          });
        }
        futureMap.get(key)!.orders.push(order);
      }
    });

    const sections: { id: string; title: string; isDelayed?: boolean; orders: Order[] }[] = [];
    if (delayed.length > 0) {
      sections.push({ id: 'delayed', title: 'Atrasadas (Atención Inmediata)', isDelayed: true, orders: delayed });
    }
    if (todayOrders.length > 0) {
      sections.push({ id: 'today', title: `Para Hoy · ${format(today, "d 'de' MMMM", { locale: es })}`, orders: todayOrders });
    }
    if (tomorrowOrders.length > 0) {
      sections.push({ id: 'tomorrow', title: `Para Mañana · ${format(tomorrow, "d 'de' MMMM", { locale: es })}`, orders: tomorrowOrders });
    }
    Array.from(futureMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .forEach(([key, group]) => {
        sections.push({ id: key, title: group.label, orders: group.orders });
      });

    return sections;
  }, [filteredOrders, today]);

  const groupedByFlavor = useMemo(() => {
    const sections: { key: FlavorKey; orders: Order[] }[] = [];
    FLAVOR_ORDER.forEach((key) => {
      const list = filteredOrders.filter((order) => detectOrderFlavors(order)[0] === key);
      if (list.length > 0) {
        sections.push({ key, orders: list });
      }
    });
    return sections;
  }, [filteredOrders]);

  const handleStatusChange = async (orderId: string, nextStatus: PreparationStatus) => {
    setUpdatingOrderId(orderId);
    try {
      await updateOrderStatus(orderId, { preparationStatus: nextStatus });
      const labels: Record<PreparationStatus, string> = {
        'not-prepared': 'No Preparada',
        'in-oven': 'En Horno',
        prepared: 'Preparada',
      };
      toast({
        title: 'Estado actualizado',
        description: `La rosca ahora está marcada como "${labels[nextStatus]}".`,
      });
    } catch (error) {
      console.error(error);
      toast({
        title: 'Error',
        description: 'No se pudo actualizar el estado de preparación.',
        variant: 'destructive',
      });
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const renderOrderCard = (order: Order) => {
    const flavors = detectOrderFlavors(order);
    const primaryTheme = FLAVOR_THEMES[flavors[0]];
    const isDelayed = new Date(order.deliveryDate) < today;
    const isInOven = order.preparationStatus === 'in-oven';
    const isCustom = order.filling === 'custom';

    return (
      <div
        key={order.id}
        className={cn(
          'relative overflow-hidden rounded-xl border shadow-sm transition-all hover:shadow-md flex flex-col',
          primaryTheme.cardBgClass,
          primaryTheme.cardBorderClass
        )}
      >
        {/* Left flavor color bar (solid or split gradient if combined custom flavors) */}
        <div
          className="absolute inset-y-0 left-0 w-2"
          style={getCardGradientBarStyle(flavors)}
        />

        {/* Subtle tinted top header */}
        <div
          className={cn(
            'bg-gradient-to-r pl-5 pr-4 pt-3 pb-2 flex items-start justify-between gap-2',
            primaryTheme.headerStripClass
          )}
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 mb-1">
              {flavors.map((flavorKey) => (
                <Badge
                  key={flavorKey}
                  className={cn(
                    'text-xs font-semibold px-2 py-0.5',
                    FLAVOR_THEMES[flavorKey].badgeClass
                  )}
                >
                  {FLAVOR_THEMES[flavorKey].label}
                </Badge>
              ))}
              {isCustom && (
                <Badge
                  variant="outline"
                  className="text-[11px] bg-white/80 dark:bg-black/30 border-dashed gap-1"
                >
                  <Sparkles className="h-3 w-3" />
                  Personalizado
                </Badge>
              )}
              {isDelayed && (
                <Badge
                  variant="outline"
                  className="bg-amber-200/90 text-amber-950 border-amber-500 text-[11px] font-bold gap-1"
                >
                  <AlertTriangle className="h-3 w-3" />
                  Retraso
                </Badge>
              )}
            </div>
            <h4 className="font-headline text-lg font-bold leading-tight text-foreground flex items-center gap-1.5 capitalize">
              <User className="h-4 w-4 shrink-0 opacity-60" />
              <span className="truncate">{order.clientName}</span>
            </h4>
          </div>

          <Badge
            variant="outline"
            className={cn(
              'shrink-0 uppercase tracking-wide text-xs font-extrabold px-2.5 py-1',
              SIZE_BADGE_STYLES[order.size]
            )}
          >
            {order.size}
          </Badge>
        </div>

        {/* Body */}
        <div className="pl-5 pr-4 py-2.5 flex-1 flex flex-col gap-2 text-sm">
          {isCustom && order.customFillingNotes && (
            <div className="rounded-md bg-white/75 dark:bg-black/25 border border-black/10 px-2.5 py-1.5 text-sm font-medium text-foreground">
              “{order.customFillingNotes}”
            </div>
          )}

          {order.extraCost > 0 && (
            <div className="rounded-md border border-amber-300 bg-amber-100/80 px-2.5 py-1.5 text-xs font-semibold text-amber-950 flex flex-wrap items-center justify-between gap-1">
              <span>
                Costo extra: +{new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(order.extraCost)}
              </span>
              {order.extraCostNotes && (
                <span className="font-normal text-amber-900">· {order.extraCostNotes}</span>
              )}
            </div>
          )}

          {order.observations && (
            <p className="text-xs text-muted-foreground italic">
              Obs: {order.observations}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-muted-foreground mt-auto pt-1">
            <span className="flex items-center gap-1">
              <CalendarDays className="h-3.5 w-3.5" />
              {format(new Date(order.deliveryDate), "EEE d MMM", { locale: es })}
            </span>
            <span className="flex items-center gap-1 text-foreground font-semibold">
              <Clock className="h-3.5 w-3.5 opacity-70" />
              {order.deliveryTime}
            </span>
            <span className="ml-auto text-[11px] uppercase tracking-wider opacity-70">
              {order.id}
            </span>
          </div>
        </div>

        {/* Quick Kitchen Status Actions */}
        <div className="pl-5 pr-3 py-2 bg-white/60 dark:bg-black/20 border-t border-black/10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold">
            {isInOven ? (
              <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
                <CookingPot className="h-3.5 w-3.5" />
                En Horno
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-rose-700 dark:text-rose-400">
                <Cake className="h-3.5 w-3.5" />
                Por Preparar
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {!isInOven && (
              <Button
                size="sm"
                variant="outline"
                disabled={updatingOrderId === order.id}
                className="h-7 px-2.5 text-xs bg-white hover:bg-amber-50 hover:text-amber-900 hover:border-amber-400"
                onClick={() => handleStatusChange(order.id, 'in-oven')}
              >
                <CookingPot className="mr-1 h-3 w-3" />
                Al Horno
              </Button>
            )}
            <Button
              size="sm"
              disabled={updatingOrderId === order.id}
              className="h-7 px-2.5 text-xs bg-green-700 hover:bg-green-800 text-white"
              onClick={() => handleStatusChange(order.id, 'prepared')}
            >
              <ChefHat className="mr-1 h-3 w-3" />
              Lista
            </Button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-5xl max-h-[92vh] flex flex-col p-0 gap-0 overflow-hidden">
        <DialogHeader className="px-6 pt-6 pb-4 border-b bg-gradient-to-r from-primary/10 via-secondary/20 to-accent/20">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <DialogTitle className="text-2xl font-headline flex items-center gap-2">
                <Cake className="h-6 w-6 text-primary" />
                Reporte de Producción
              </DialogTitle>
              <DialogDescription className="mt-0.5 text-sm">
                {rangeLabel} · Vista visual codificada por color de sabor
              </DialogDescription>
            </div>

            <div className="flex items-center gap-1.5 bg-background/80 p-1 rounded-lg border w-fit">
              <Button
                type="button"
                size="sm"
                variant={groupMode === 'date' ? 'default' : 'ghost'}
                className="h-7 text-xs gap-1"
                onClick={() => setGroupMode('date')}
              >
                <CalendarDays className="h-3.5 w-3.5" />
                Por Entrega
              </Button>
              <Button
                type="button"
                size="sm"
                variant={groupMode === 'flavor' ? 'default' : 'ghost'}
                className="h-7 text-xs gap-1"
                onClick={() => setGroupMode('flavor')}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Por Sabor
              </Button>
            </div>
          </div>

          {/* KPI Summary Row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-4">
            <div className="rounded-xl bg-background/90 border p-3 shadow-sm">
              <p className="text-xs text-muted-foreground font-medium">Total a Preparar</p>
              <p className="text-3xl font-headline font-bold leading-tight mt-0.5">
                {upcomingOrders.length}
              </p>
              <p className="text-[11px] text-muted-foreground mt-1">
                {stats.notPreparedCount} sin iniciar · {stats.inOvenCount} en horno
              </p>
              {stats.extraCostCount > 0 && (
                <p className="text-[11px] font-semibold text-amber-800 mt-0.5">
                  {stats.extraCostCount} con extras (+{new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(stats.extraCostSum)})
                </p>
              )}
            </div>

            <div className="rounded-xl bg-background/90 border p-3 shadow-sm">
              <p className="text-xs text-muted-foreground font-medium mb-1.5">Por Tamaño</p>
              <div className="flex flex-wrap gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold bg-sky-50 text-sky-900 border-sky-200">
                  {stats.sizeCounts.chica} Chica
                </span>
                <span className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold bg-amber-50 text-amber-900 border-amber-200">
                  {stats.sizeCounts.mediana} Med.
                </span>
                <span className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold bg-slate-900 text-white border-slate-900">
                  {stats.sizeCounts.grande} Gde.
                </span>
              </div>
            </div>

            <div
              className={cn(
                'rounded-xl border p-3 shadow-sm',
                stats.delayedCount > 0
                  ? 'bg-amber-50 border-amber-300'
                  : 'bg-green-50 border-green-200'
              )}
            >
              <p
                className={cn(
                  'text-xs font-medium',
                  stats.delayedCount > 0 ? 'text-amber-800' : 'text-green-800'
                )}
              >
                Estado de Tiempo
              </p>
              <p
                className={cn(
                  'text-2xl font-headline font-bold leading-tight mt-0.5 flex items-center gap-1.5',
                  stats.delayedCount > 0 ? 'text-amber-900' : 'text-green-800'
                )}
              >
                {stats.delayedCount > 0 ? (
                  <>
                    <AlertTriangle className="h-5 w-5" />
                    {stats.delayedCount} {stats.delayedCount === 1 ? 'atrasada' : 'atrasadas'}
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-5 w-5" />
                    Al día
                  </>
                )}
              </p>
            </div>

            <div className="rounded-xl bg-background/90 border p-3 shadow-sm flex flex-col justify-between">
              <p className="text-xs text-muted-foreground font-medium">Distribución de Sabores</p>
              {upcomingOrders.length > 0 ? (
                <>
                  <div className="h-3.5 w-full rounded-full overflow-hidden flex bg-muted mt-1.5">
                    {FLAVOR_ORDER.map((key) => {
                      const count = stats.flavorCounts[key];
                      if (count === 0) return null;
                      const pct = (count / upcomingOrders.length) * 100;
                      return (
                        <div
                          key={key}
                          style={{ width: `${pct}%`, backgroundColor: FLAVOR_THEMES[key].hex }}
                          title={`${FLAVOR_THEMES[key].label}: ${count}`}
                          className="h-full transition-all"
                        />
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap gap-x-2.5 gap-y-0.5 mt-1.5 text-[11px] font-medium">
                    {FLAVOR_ORDER.map((key) => {
                      const count = stats.flavorCounts[key];
                      if (count === 0) return null;
                      return (
                        <span key={key} className="inline-flex items-center gap-1">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: FLAVOR_THEMES[key].hex }}
                          />
                          {count}
                        </span>
                      );
                    })}
                  </div>
                </>
              ) : (
                <p className="text-xs text-muted-foreground mt-1">Sin pedidos activos</p>
              )}
            </div>
          </div>

          {/* Interactive Color Legend & Filters */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedFlavor('all')}
                className={cn(
                  'rounded-full border px-3 py-1 text-xs font-semibold transition-all',
                  selectedFlavor === 'all'
                    ? 'bg-foreground text-background border-foreground'
                    : 'bg-background text-foreground border-border hover:bg-muted'
                )}
              >
                Todos ({upcomingOrders.length})
              </button>
              {FLAVOR_ORDER.map((key) => {
                const theme = FLAVOR_THEMES[key];
                const isActive = selectedFlavor === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedFlavor(isActive ? 'all' : key)}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-all',
                      isActive ? theme.filterActiveClass : theme.filterIdleClass
                    )}
                  >
                    <span
                      className={cn(
                        'h-2.5 w-2.5 rounded-full',
                        isActive ? 'bg-white' : theme.dotClass
                      )}
                    />
                    {theme.shortLabel} ({stats.filterCounts[key]})
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1">
              {(['all', 'chica', 'mediana', 'grande'] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setSelectedSize(sz)}
                  className={cn(
                    'rounded-md border px-2 py-1 text-[11px] font-semibold capitalize transition-colors',
                    selectedSize === sz
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-background text-muted-foreground border-border hover:bg-muted'
                  )}
                >
                  {sz === 'all' ? 'Todos' : sz}
                </button>
              ))}
            </div>
          </div>
        </DialogHeader>

        {/* Scrollable Card Grid */}
        <div className="flex-1 overflow-y-auto px-6 py-5 bg-muted/20">
          {filteredOrders.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 text-center gap-2">
              <CheckCircle2 className="h-12 w-12 text-green-600/70" />
              <p className="text-lg font-headline font-semibold text-foreground">
                {upcomingOrders.length === 0
                  ? '¡No hay roscas pendientes de preparar!'
                  : 'Ninguna rosca coincide con los filtros seleccionados'}
              </p>
              {upcomingOrders.length > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSelectedFlavor('all');
                    setSelectedSize('all');
                  }}
                >
                  Mostrar todas
                </Button>
              )}
            </div>
          ) : groupMode === 'date' ? (
            <div className="space-y-6">
              {groupedByDate.map((section) => (
                <section key={section.id} className="space-y-3">
                  <div className="flex items-center gap-2">
                    <h3
                      className={cn(
                        'font-headline text-lg font-bold capitalize',
                        section.isDelayed ? 'text-amber-700' : 'text-foreground'
                      )}
                    >
                      {section.title}
                    </h3>
                    <Badge variant={section.isDelayed ? 'destructive' : 'secondary'}>
                      {section.orders.length} {section.orders.length === 1 ? 'rosca' : 'roscas'}
                    </Badge>
                    <div className="h-px flex-1 bg-border" />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {section.orders.map(renderOrderCard)}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <div className="space-y-6">
              {groupedByFlavor.map(({ key, orders: flavorOrders }) => {
                const theme = FLAVOR_THEMES[key];
                return (
                  <section key={key} className="space-y-3">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-4 w-4 rounded-full shrink-0"
                        style={{ backgroundColor: theme.hex }}
                      />
                      <h3 className="font-headline text-lg font-bold" style={{ color: theme.hex }}>
                        {theme.label}
                      </h3>
                      <Badge className={theme.badgeClass}>
                        {flavorOrders.length} {flavorOrders.length === 1 ? 'rosca' : 'roscas'}
                      </Badge>
                      <div className="h-px flex-1 bg-border" />
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      {flavorOrders.map(renderOrderCard)}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </div>

        <DialogFooter className="px-6 py-3 border-t bg-background flex items-center justify-between sm:justify-between">
          <p className="text-xs text-muted-foreground hidden sm:block">
            Tip: los rellenos personalizados detectan automáticamente <strong>nutela</strong> (café), <strong>zarza</strong> (rojo) y <strong>tradicional/ate</strong> (verde).
          </p>
          <DialogClose asChild>
            <Button type="button" variant="secondary">
              Cerrar
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
