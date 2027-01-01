
'use client';

import { useState, useEffect, useMemo, useTransition } from 'react';
import { getOrders, subscribeToOrders } from '@/lib/data';
import { DataTable } from './data-table';
import { columns } from './columns';
import type { Order } from '@/lib/definitions';
import { Button } from '@/components/ui/button';
import { CalendarIcon, Download, RefreshCw, BarChart, Cake } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { format, isSameDay } from 'date-fns';
import { es } from 'date-fns/locale';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { ProductionReportDialog } from './production-report-dialog';
import { DEFAULT_SETTINGS, subscribeToSettings } from '@/lib/settings';
import { useToast } from '@/hooks/use-toast';


interface DailyReport {
  totalRevenue: number;
  
  depositsTotal: number;
  depositsByCash: number;
  depositsByTransfer: number;

  liquidationsTotal: number;
  liquidationsByCash: number;
  liquidationsByTransfer: number;

  totalByCash: number;
  totalByTransfer: number;

  extraCostsTotal: number;
  extraCostOrders: Order[];
  
  orders: Order[];
}

const calculateDailyReport = (reportDate: Date, allOrders: Order[]): DailyReport => {
    let depositsByCash = 0;
    let depositsByTransfer = 0;
    let liquidationsByCash = 0;
    let liquidationsByTransfer = 0;
    let extraCostsTotal = 0;

    // We now iterate through ALL orders, not just the ones created today.
    allOrders.forEach(order => {
        const isRegisteredToday = isSameDay(order.registrationDate, reportDate);

        if (isRegisteredToday && order.extraCost > 0) {
            extraCostsTotal += order.extraCost;
        }

        // 1. Check for deposits made on the report date.
        if (order.initialDeposit > 0 && isRegisteredToday) {
             if (order.paymentMethod === 'efectivo') {
                depositsByCash += order.initialDeposit;
            } else if (order.paymentMethod === 'transferencia') {
                depositsByTransfer += order.initialDeposit;
            }
        }

        // 2. Check for liquidations made on the report date.
        const remainingAmount = order.totalCost - order.initialDeposit;
        if (order.paymentStatus === 'paid' && order.liquidationDate && isSameDay(order.liquidationDate, reportDate) && remainingAmount > 0) {
            if (order.liquidationPaymentMethod === 'efectivo') {
                liquidationsByCash += remainingAmount;
            } else if (order.liquidationPaymentMethod === 'transferencia') {
                liquidationsByTransfer += remainingAmount;
            }
        }
    });

    const depositsTotal = depositsByCash + depositsByTransfer;
    const liquidationsTotal = liquidationsByCash + liquidationsByTransfer;
    const totalByCash = depositsByCash + liquidationsByCash;
    const totalByTransfer = depositsByTransfer + liquidationsByTransfer;
    const totalRevenue = totalByCash + totalByTransfer;

    // The list of movements should include orders registered OR liquidated on the report date.
    const ordersForReportList = allOrders.filter(order => 
      isSameDay(order.registrationDate, reportDate) || 
      (order.liquidationDate && isSameDay(order.liquidationDate, reportDate))
    );

    const extraCostOrders = ordersForReportList.filter(order => order.extraCost > 0);

    return { 
      totalRevenue,
      depositsTotal,
      depositsByCash,
      depositsByTransfer,
      liquidationsTotal,
      liquidationsByCash,
      liquidationsByTransfer,
      totalByCash,
      totalByTransfer,
      extraCostsTotal,
      extraCostOrders,
      orders: ordersForReportList 
    };
};

const DailyCashReportDialog = ({ date, orders, open, onOpenChange }: { date: Date, orders: Order[], open: boolean, onOpenChange: (open: boolean) => void }) => {
  const report = useMemo(() => calculateDailyReport(date, orders), [date, orders]);
  
  const formatCurrency = (amount: number) => new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(amount);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Corte de Caja - {format(date, 'PPP', { locale: es })}</DialogTitle>
          <DialogDescription>
            Resumen de ingresos registrados en esta fecha.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-6 py-4 text-sm">
            <div className="rounded-lg bg-muted p-4 space-y-2">
                <div className="flex justify-between items-center font-bold text-lg">
                    <span>Ingreso Total del Día:</span>
                    <span>{formatCurrency(report.totalRevenue)}</span>
                </div>
                <div className="flex justify-between items-center text-muted-foreground pl-4">
                    <span>- En Efectivo:</span>
                    <span className='font-medium'>{formatCurrency(report.totalByCash)}</span>
                </div>
                <div className="flex justify-between items-center text-muted-foreground pl-4">
                    <span>- En Transferencia:</span>
                    <span className='font-medium'>{formatCurrency(report.totalByTransfer)}</span>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2 rounded-md border p-3">
                  <h4 className="font-semibold text-center">Anticipos del Día</h4>
                   <div className="flex justify-between items-center font-semibold">
                      <span>Total Anticipos:</span>
                      <span>{formatCurrency(report.depositsTotal)}</span>
                  </div>
                  <div className="flex justify-between items-center pl-2 text-muted-foreground text-xs">
                      <span>- Efectivo:</span>
                      <span>{formatCurrency(report.depositsByCash)}</span>
                  </div>
                  <div className="flex justify-between items-center pl-2 text-muted-foreground text-xs">
                      <span>- Transferencia:</span>
                      <span>{formatCurrency(report.depositsByTransfer)}</span>
                  </div>
              </div>
               <div className="space-y-2 rounded-md border p-3">
                  <h4 className="font-semibold text-center">Liquidaciones del Día</h4>
                   <div className="flex justify-between items-center font-semibold">
                      <span>Total Liquidado:</span>
                      <span>{formatCurrency(report.liquidationsTotal)}</span>
                  </div>
                   <div className="flex justify-between items-center pl-2 text-muted-foreground text-xs">
                      <span>- Efectivo:</span>
                      <span>{formatCurrency(report.liquidationsByCash)}</span>
                  </div>
                  <div className="flex justify-between items-center pl-2 text-muted-foreground text-xs">
                      <span>- Transferencia:</span>
                      <span>{formatCurrency(report.liquidationsByTransfer)}</span>
                  </div>
              </div>
            </div>

            <div className="rounded-lg border border-amber-300 bg-amber-50/70 p-3 space-y-2">
                <div className="flex justify-between items-center font-semibold text-amber-950">
                    <span>Apartado Especial · Costos Extras del Día</span>
                    <span>{formatCurrency(report.extraCostsTotal)}</span>
                </div>
                <p className="text-[11px] text-amber-900/80">
                    Incluido dentro del total general de los pedidos y cobros del día.
                </p>
                {report.extraCostOrders.length > 0 ? (
                    <ul className="pl-3 text-xs text-amber-950 list-disc list-inside max-h-20 overflow-y-auto space-y-0.5">
                        {report.extraCostOrders.map(order => (
                            <li key={`extra-${order.id}`}>
                                {order.clientName}: +{formatCurrency(order.extraCost)}
                                {order.extraCostNotes ? ` (${order.extraCostNotes})` : ''}
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="text-xs text-amber-900/75">Sin costos extras registrados en esta fecha.</p>
                )}
            </div>

             <div className="space-y-1">
                <h4 className="font-semibold">Movimientos del Día ({report.orders.length}):</h4>
                {report.orders.length > 0 ? (
                    <ul className="pl-4 text-muted-foreground text-xs list-disc list-inside max-h-24 overflow-y-auto">
                        {report.orders.map(order => {
                           // Determine which movements happened on the report date for this order
                           const isRegistrationWithDeposit = isSameDay(order.registrationDate, date) && order.initialDeposit > 0;
                           const isLiquidation = order.liquidationDate && isSameDay(order.liquidationDate, date) && (order.totalCost - order.initialDeposit) > 0;
                           
                           return (
                            <li key={order.id}>
                                {order.clientName} - {formatCurrency(order.totalCost)}
                                {order.extraCost > 0 && (
                                    <span className="ml-1 text-amber-700 font-medium">
                                        [Incl. +{formatCurrency(order.extraCost)} extra]
                                    </span>
                                )}
                                {isRegistrationWithDeposit && (
                                    <span className="ml-1 text-blue-600">
                                        (Anticipo: {formatCurrency(order.initialDeposit)} - {order.paymentMethod})
                                    </span>
                                )}
                                {isLiquidation && (
                                     <span className="ml-1 text-green-600">
                                        (Liquidación: {formatCurrency(order.totalCost - order.initialDeposit)} - {order.liquidationPaymentMethod})
                                    </span>
                                )}
                            </li>
                        )})}
                    </ul>
                ) : (
                    <p className="pl-4 text-muted-foreground text-xs">No se registraron movimientos en esta fecha.</p>
                )}
            </div>
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="secondary">Cerrar</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default function OrderDashboard() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [filterDate, setFilterDate] = useState<Date | undefined>(undefined);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isPending, startTransition] = useTransition();
  const [isReportOpen, setReportOpen] = useState(false);
  const [isProductionReportOpen, setProductionReportOpen] = useState(false);
  const [reportDate, setReportDate] = useState(new Date());
  const [showDelivered, setShowDelivered] = useState(false);
  const [productionDaysAhead, setProductionDaysAhead] = useState(DEFAULT_SETTINGS.productionDaysAhead);
  const [subscriptionError, setSubscriptionError] = useState<Error | null>(null);
  const { toast } = useToast();

  if (subscriptionError) {
    throw subscriptionError;
  }

  const fetchOrders = () => {
    startTransition(async () => {
      try {
        const allOrders = await getOrders();
        setOrders(allOrders);
      } catch (error) {
        console.error(error);
        toast({
          title: 'Error',
          description: 'No se pudieron actualizar los pedidos desde Firebase.',
          variant: 'destructive',
        });
      }
    });
  };

  useEffect(() => {
    const unsubscribeOrders = subscribeToOrders(
      (liveOrders) => {
        setOrders(liveOrders);
        setIsInitialLoading(false);
      },
      (err) => {
        setIsInitialLoading(false);
        setSubscriptionError(err);
      }
    );

    const unsubscribeSettings = subscribeToSettings((nextSettings) => {
      setProductionDaysAhead(nextSettings.productionDaysAhead);
    });

    return () => {
      unsubscribeOrders();
      unsubscribeSettings();
    };
  }, []);

  const filteredOrders = useMemo(() => {
    let ordersToFilter = orders;

    if (!showDelivered) {
      ordersToFilter = ordersToFilter.filter(order => order.deliveryStatus === 'pending');
    }

    if (filterDate) {
      ordersToFilter = ordersToFilter.filter(order => {
        const orderDate = new Date(order.deliveryDate);
        const filterDay = new Date(filterDate);
        return orderDate.getFullYear() === filterDay.getFullYear() &&
               orderDate.getMonth() === filterDay.getMonth() &&
               orderDate.getDate() === filterDay.getDate();
      });
    }
    
    return ordersToFilter;
  }, [orders, filterDate, showDelivered]);

  const handleOpenReport = () => {
    setReportDate(filterDate || new Date());
    setReportOpen(true);
  };

  const formatCurrency = (amount: number) => new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(amount);

  const exportToPDF = () => {
    const doc = new jsPDF({ orientation: 'landscape' });
    const reportTargetDate = filterDate || new Date();
    const dailyReport = calculateDailyReport(reportTargetDate, orders);

    doc.setFont('Playfair Display', 'bold');
    doc.setFontSize(22);
    doc.text('El mundo de Cioccolatini - Reporte de Pedidos', 14, 22);
    
    doc.setFont('Lato', 'normal');
    doc.setFontSize(11);
    doc.setTextColor(100);
    doc.text(`Fecha de reporte: ${format(new Date(), 'PPP', { locale: es })}`, 14, 30);
    
    let tableStartY = 40;

    if (filterDate) {
      doc.text(`Mostrando pedidos para entregar el: ${format(filterDate, 'PPP', { locale: es })}`, 14, 36);
      tableStartY = 45;
    } else {
       doc.text(`Mostrando todos los pedidos pendientes`, 14, 36);
       tableStartY = 45;
    }

    // Daily income summary
    const dailyIncomeDate = filterDate || new Date();
    const incomeReport = calculateDailyReport(dailyIncomeDate, orders);
    
    doc.setFontSize(14);
    doc.setFont('Playfair Display', 'bold');
    doc.text(`Resumen de Ingresos (${format(dailyIncomeDate, 'PPP', { locale: es })})`, doc.internal.pageSize.getWidth() - 15, 22, { align: 'right' });
    
    doc.setFontSize(10);
    doc.setFont('Lato', 'normal');
    let summaryY = 30;
    const summaryX = doc.internal.pageSize.getWidth() - 15;
    
    doc.text(`Ingreso Total del Día: ${formatCurrency(incomeReport.totalRevenue)}`, summaryX, summaryY, { align: 'right' });
    summaryY += 5;
    doc.text(`Total Efectivo: ${formatCurrency(incomeReport.totalByCash)}`, summaryX, summaryY, { align: 'right' });
    summaryY += 5;
    doc.text(`Total Transferencia: ${formatCurrency(incomeReport.totalByTransfer)}`, summaryX, summaryY, { align: 'right' });
    summaryY += 5;
    doc.text(`Costos Extras (pedidos del día): ${formatCurrency(incomeReport.extraCostsTotal)}`, summaryX, summaryY, { align: 'right' });

    const tableExtraTotal = filteredOrders.reduce((acc, o) => acc + (o.extraCost || 0), 0);
    const tableGrandTotal = filteredOrders.reduce((acc, o) => acc + o.totalCost, 0);

    autoTable(doc, {
      startY: tableStartY + 12,
      head: [['Nombre Cliente', 'Tamaño', 'Relleno', 'Fecha Entrega', 'Costo Extra', 'Costo Total', 'Anticipo', 'Método Anticipo', 'Saldo Pendiente', 'Pago', 'Entrega', 'Preparación']],
      body: filteredOrders.map(order => {
        const remainingBalance = order.totalCost - order.initialDeposit;
        const extraLabel = order.extraCost > 0
          ? `${formatCurrency(order.extraCost)}${order.extraCostNotes ? ` (${order.extraCostNotes})` : ''}`
          : formatCurrency(0);
        return [
          order.clientName,
          order.size,
          order.filling === 'custom' && order.customFillingNotes ? `Personalizado: ${order.customFillingNotes}` : order.filling,
          `${format(new Date(order.deliveryDate), 'PPP', { locale: es })} - ${order.deliveryTime}`,
          extraLabel,
          formatCurrency(order.totalCost),
          formatCurrency(order.initialDeposit),
          order.paymentMethod || 'N/A',
          formatCurrency(remainingBalance > 0 ? remainingBalance : 0),
          order.paymentStatus === 'paid' ? 'Pagado' : (order.paymentStatus === 'anticipo' ? 'Anticipo' : 'No Pagado'),
          order.deliveryStatus === 'delivered' ? 'Entregado' : 'Pendiente',
          order.preparationStatus === 'prepared' ? 'Preparada' : (order.preparationStatus === 'in-oven' ? 'En Horno' : 'No Preparada'),
        ]
      }),
      theme: 'grid',
      headStyles: {
        fillColor: [38, 25, 66], 
        textColor: [255, 255, 255],
        font: 'Lato',
        fontStyle: 'bold',
      },
      styles: {
        font: 'Lato',
        fontSize: 8,
      },
      columnStyles: {
        3: { cellWidth: 35 }, // Fecha Entrega
      }
    });

    const finalY = ((doc as any).lastAutoTable?.finalY ?? tableStartY + 25) + 8;
    doc.setFontSize(10);
    doc.setFont('Lato', 'bold');
    doc.setTextColor(40);
    doc.text(
      `Resumen de tabla · Costos Extras: ${formatCurrency(tableExtraTotal)}   |   Total General (con extras): ${formatCurrency(tableGrandTotal)}`,
      14,
      finalY
    );

    const pageCount = (doc as any).internal.getNumberOfPages();
    for(let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.setFontSize(10);
        doc.text(`Página ${i} de ${pageCount}`, doc.internal.pageSize.getWidth() - 20, doc.internal.pageSize.getHeight() - 10);
    }

    doc.save(`reporte-pedidos-cioccolatini-${new Date().toISOString().split('T')[0]}.pdf`);
  };

  return (
    <div className="flex h-full flex-col gap-4">
      <div className="flex items-center justify-between flex-wrap gap-y-2">
        <h2 className="font-headline text-lg font-bold">Pedidos Actuales</h2>
        <div className="flex items-center gap-2 flex-wrap">
           <Popover>
            <PopoverTrigger asChild>
              <Button
                variant={'outline'}
                className="w-full sm:w-[240px] justify-start text-left font-normal"
              >
                <CalendarIcon className="mr-2 h-4 w-4" />
                {filterDate ? format(filterDate, 'PPP', { locale: es }) : <span>Filtrar por fecha</span>}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="end">
              <Calendar
                mode="single"
                selected={filterDate}
                onSelect={setFilterDate}
                initialFocus
                locale={es}
              />
            </PopoverContent>
          </Popover>
          <Button onClick={() => setFilterDate(undefined)} variant="ghost" disabled={!filterDate}>Limpiar</Button>
          <div className="flex items-center space-x-2">
            <Switch
                id="show-delivered"
                checked={showDelivered}
                onCheckedChange={setShowDelivered}
            />
            <Label htmlFor="show-delivered">Mostrar Entregados</Label>
          </div>
          <Button onClick={exportToPDF} variant="outline" size="sm">
            <Download className="mr-2 h-4 w-4" />
            PDF
          </Button>
           <Button onClick={fetchOrders} variant="outline" size="icon" disabled={isPending} aria-label="Refrescar pedidos">
             <RefreshCw className={`h-4 w-4 ${isPending ? 'animate-spin' : ''}`} />
           </Button>
        </div>
      </div>
      <div className="flex items-center gap-2">
          <Button onClick={() => setProductionReportOpen(true)} variant="outline">
            <Cake className="mr-2 h-4 w-4" />
            Reporte de Producción
          </Button>
          <Button onClick={handleOpenReport} variant="outline">
            <BarChart className="mr-2 h-4 w-4" />
            Corte de Caja Diario
          </Button>
      </div>
      {isInitialLoading || isPending ? <p>Cargando pedidos...</p> : <DataTable columns={columns} data={filteredOrders} />}
      <DailyCashReportDialog
        date={reportDate}
        orders={orders}
        open={isReportOpen}
        onOpenChange={setReportOpen}
       />
       <ProductionReportDialog
        orders={orders}
        open={isProductionReportOpen}
        onOpenChange={setProductionReportOpen}
        daysAhead={productionDaysAhead}
       />
    </div>
  );
}
