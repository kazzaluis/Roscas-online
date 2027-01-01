
"use client";

import { ColumnDef } from "@tanstack/react-table";
import { ArrowUpDown, MoreHorizontal, CheckCircle, XCircle, Package, Truck, DollarSign, Trash2, Eye, CircleDollarSign, Banknote, Smartphone, User, Cake, ChefHat, CookingPot, AlertTriangle, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
  DropdownMenuPortal,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogClose,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import type { DashboardRow, PaymentStatus, DeliveryStatus, PaymentMethod, PreparationStatus } from "@/lib/definitions";
import { updateOrderStatus, deleteOrder, deleteDirectSale } from "@/lib/data";
import { useToast } from "@/hooks/use-toast";
import { useState, useTransition } from "react";
import { format, startOfToday } from "date-fns";
import { es } from "date-fns/locale";
import Link from 'next/link';
import { detectOrderFlavors, FLAVOR_THEMES } from "@/lib/flavor-utils";
import { summarizeDirectSales } from "@/lib/direct-sales-summary";


const StatusBadge = ({ status, type }: { status: PaymentStatus | DeliveryStatus | PreparationStatus, type: 'payment' | 'delivery' | 'preparation' }) => {
  if (type === 'payment') {
    switch (status) {
      case 'paid':
        return (
          <Badge variant="default" className="bg-green-600 hover:bg-green-700">
            <DollarSign className="mr-1 h-3 w-3" />
            Pagado
          </Badge>
        );
      case 'anticipo':
        return (
          <Badge variant="secondary" className="bg-blue-500 text-white hover:bg-blue-600">
            <CircleDollarSign className="mr-1 h-3 w-3" />
            Anticipo
          </Badge>
        );
      case 'unpaid':
        return (
          <Badge variant="destructive">
            <XCircle className="mr-1 h-3 w-3" />
            No Pagado
          </Badge>
        );
      default:
        return <Badge variant="outline">{status}</Badge>
    }
  }

  if (type === 'delivery') {
    const isDelivered = status === 'delivered';
    return (
      <Badge variant={isDelivered ? 'default' : 'outline'}>
          {isDelivered ? <Truck className="mr-1 h-3 w-3" /> : <Package className="mr-1 h-3 w-3" />}
          {status === 'delivered' ? 'Entregado' : 'Pendiente'}
      </Badge>
    );
  }

  // Preparation status
  switch (status) {
    case 'prepared':
      return (
        <Badge variant="default" className="bg-green-600 hover:bg-green-700">
          <ChefHat className="mr-1 h-3 w-3" />
          Preparada
        </Badge>
      );
    case 'in-oven':
      return (
        <Badge variant="secondary" className="bg-yellow-500 text-white hover:bg-yellow-600">
          <CookingPot className="mr-1 h-3 w-3" />
          En Horno
        </Badge>
      );
    case 'not-prepared':
      return (
        <Badge variant="destructive">
          <Cake className="mr-1 h-3 w-3" />
          No Preparada
        </Badge>
      );
    default:
      return <Badge variant="outline">{status}</Badge>;
  }
};

const formatCurrency = (amount: number) => new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(amount);

const DirectSalesDetailsDialog = ({ row, children }: { row: DashboardRow, children: React.ReactNode }) => {
  const sales = row.directSalesItems ?? [];
  const summary = summarizeDirectSales(sales);
  const { toast } = useToast();
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleDeleteSale = async (saleId: string) => {
    setDeletingId(saleId);
    try {
      await deleteDirectSale(saleId);
      toast({
        title: "Venta eliminada",
        description: "La venta directa se eliminó del registro del día.",
      });
    } catch (error) {
      console.error(error);
      toast({
        title: "Error",
        description: "No se pudo eliminar la venta directa.",
        variant: "destructive",
      });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-2xl font-headline flex items-center gap-2">
            <Store className="h-5 w-5 text-primary" />
            Desglose de Ventas Directas ({summary.count})
          </DialogTitle>
          <DialogDescription>
            Mostrador · {format(new Date(row.deliveryDate), "PPP", { locale: es })}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-2 text-sm">
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-lg border p-3 text-center">
              <p className="text-xs text-muted-foreground">Chicas</p>
              <p className="text-2xl font-bold">{summary.sizeCounts.chica}</p>
            </div>
            <div className="rounded-lg border p-3 text-center">
              <p className="text-xs text-muted-foreground">Medianas</p>
              <p className="text-2xl font-bold">{summary.sizeCounts.mediana}</p>
            </div>
            <div className="rounded-lg border p-3 text-center">
              <p className="text-xs text-muted-foreground">Grandes</p>
              <p className="text-2xl font-bold">{summary.sizeCounts.grande}</p>
            </div>
          </div>

          <div className="rounded-lg bg-muted p-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs text-muted-foreground">Total del Día en Ventas Directas</p>
              <p className="text-xl font-bold">{formatCurrency(summary.totalRevenue)}</p>
            </div>
            <div className="text-right text-xs text-muted-foreground space-y-0.5">
              <p>Efectivo: <span className="font-semibold text-foreground">{formatCurrency(summary.cashRevenue)}</span></p>
              <p>Transferencia: <span className="font-semibold text-foreground">{formatCurrency(summary.transferRevenue)}</span></p>
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="font-semibold">Detalle individual ({sales.length})</h4>
            <div className="max-h-60 overflow-y-auto divide-y rounded-md border">
              {sales.map((sale) => (
                <div key={sale.id} className="flex items-center justify-between gap-3 px-3 py-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold capitalize">
                      {sale.size} · {sale.filling === 'custom' ? `Personalizado${sale.customFillingNotes ? `: ${sale.customFillingNotes}` : ''}` : sale.filling}
                    </p>
                    <p className="text-muted-foreground capitalize">
                      {format(sale.saleDate, 'HH:mm', { locale: es })} hrs · {sale.paymentMethod}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-semibold">{formatCurrency(sale.totalCost)}</span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground hover:text-destructive"
                      disabled={deletingId === sale.id}
                      onClick={() => handleDeleteSale(sale.id)}
                      aria-label="Eliminar venta directa"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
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

const OrderDetailsDialog = ({ order, children }: { order: DashboardRow, children: React.ReactNode }) => {
  const PaymentMethodIcon = ({ method }: { method?: PaymentMethod }) => {
    if (method === 'efectivo') {
      return <Banknote className="inline-block mr-1 h-4 w-4 text-green-600" />;
    }
    if (method === 'transferencia') {
      return <Smartphone className="inline-block mr-1 h-4 w-4 text-blue-600" />;
    }
    return null;
  };

  const remainingBalance = order.totalCost - order.initialDeposit;
  const isPaid = order.paymentStatus === 'paid';
  
  return (
     <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-2xl font-headline">Pedido de: {order.clientName}</DialogTitle>
          <DialogDescription>
            ID: {order.id} | Registrado el {format(order.registrationDate, "PPP 'a las' HH:mm", { locale: es })}.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4 text-base">
          <div className="grid grid-cols-[180px_1fr] items-center gap-4">
            <Label className="text-right font-medium text-muted-foreground">Tamaño:</Label>
            <span className="capitalize font-semibold text-lg">{order.size}</span>
          </div>
          <div className="grid grid-cols-[180px_1fr] items-center gap-4">
            <Label className="text-right font-medium text-muted-foreground">Relleno:</Label>
            <span className="capitalize font-semibold text-lg">{order.filling === 'custom' ? 'Personalizado' : order.filling}</span>
          </div>
          {order.filling === 'custom' && (
            <div className="grid grid-cols-[180px_1fr] items-start gap-4">
              <Label className="text-right font-medium text-muted-foreground pt-1">Notas Personalizadas:</Label>
              <p className="bg-muted p-2 rounded-md text-base">{order.customFillingNotes}</p>
            </div>
          )}
          <div className="grid grid-cols-[180px_1fr] items-center gap-4">
            <Label className="text-right font-medium text-muted-foreground">Fecha y Hora de Entrega:</Label>
            <span className="font-semibold text-lg">{format(order.deliveryDate, "PPP", { locale: es })} - {order.deliveryTime}</span>
          </div>
          <div className="grid grid-cols-[180px_1fr] items-center gap-4">
            <Label className="text-right font-medium text-muted-foreground">Teléfono Contacto:</Label>
            <span className="font-semibold text-lg">{order.contactPhone}</span>
          </div>
          <div className="grid grid-cols-[180px_1fr] items-center gap-4">
            <Label className="text-right font-medium text-muted-foreground">Estado Preparación:</Label>
            <StatusBadge status={order.preparationStatus} type="preparation" />
          </div>
          
          <div className="border-t my-2"></div>
          <h4 className="font-headline text-xl font-bold">Resumen Financiero</h4>

          {order.extraCost > 0 && (
            <>
              <div className="grid grid-cols-[180px_1fr] items-center gap-4">
                <Label className="text-right font-medium text-muted-foreground">Precio Base Rosca:</Label>
                <span className="font-semibold text-lg">{formatCurrency(Math.max(0, order.totalCost - order.extraCost))}</span>
              </div>
              <div className="grid grid-cols-[180px_1fr] items-start gap-4">
                <Label className="text-right font-medium text-muted-foreground pt-0.5">Costo Extra:</Label>
                <div className="flex flex-col">
                  <span className="font-semibold text-lg text-amber-700">+{formatCurrency(order.extraCost)}</span>
                  {order.extraCostNotes && (
                    <span className="text-sm text-muted-foreground">{order.extraCostNotes}</span>
                  )}
                </div>
              </div>
            </>
          )}

          <div className="grid grid-cols-[180px_1fr] items-center gap-4">
            <Label className="text-right font-medium text-muted-foreground">Costo Total:</Label>
            <span className="font-bold text-3xl">{formatCurrency(order.totalCost)}</span>
          </div>
          
          {order.initialDeposit > 0 && (
             <div className="grid grid-cols-[180px_1fr] items-center gap-4">
              <Label className="text-right font-medium text-muted-foreground">Anticipo:</Label>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-lg">{formatCurrency(order.initialDeposit)}</span>
                {order.paymentMethod && (
                    <div className="flex items-center text-sm text-muted-foreground">
                        (<PaymentMethodIcon method={order.paymentMethod} />
                        <span className="capitalize">{order.paymentMethod}</span>)
                    </div>
                )}
              </div>
            </div>
          )}
          
           {isPaid && order.liquidationPaymentMethod && remainingBalance > 0 && (
            <div className="grid grid-cols-[180px_1fr] items-center gap-4">
               <Label className="text-right font-medium text-muted-foreground">Liquidación:</Label>
                <div className="flex items-center gap-2">
                    <span className="font-semibold text-lg">{formatCurrency(remainingBalance)}</span>
                    <div className="flex items-center text-sm text-muted-foreground">
                        (<PaymentMethodIcon method={order.liquidationPaymentMethod} />
                        <span className="capitalize">{order.liquidationPaymentMethod}</span>)
                    </div>
               </div>
             </div>
           )}

          {!isPaid && remainingBalance > 0 && (
            <div className="grid grid-cols-[180px_1fr] items-center gap-4">
              <Label className="text-right font-medium text-muted-foreground">Saldo Pendiente:</Label>
              <span className="font-bold text-2xl text-red-600">{formatCurrency(remainingBalance)}</span>
            </div>
          )}

          {isPaid && (
            <div className="grid grid-cols-[180px_1fr] items-center gap-4 text-green-600">
              <Label className="text-right font-medium text-muted-foreground">Estado:</Label>
              <span className="font-bold text-2xl">Pagado en su Totalidad</span>
            </div>
          )}

           <div className="border-t my-2"></div>

          {order.observations && (
            <div className="grid grid-cols-[180px_1fr] items-start gap-4">
              <Label className="text-right font-medium text-muted-foreground pt-1">Observaciones:</Label>
              <p className="bg-muted p-2 rounded-md text-base">{order.observations}</p>
            </div>
          )}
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


const ActionsCell = ({ row }: { row: any }) => {
  const order = row.original as DashboardRow;
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();

  if (order.isDirectSaleGroup) {
    return (
      <DirectSalesDetailsDialog row={order}>
        <Button variant="ghost" size="sm" className="h-8 gap-1.5 text-xs">
          <Eye className="h-3.5 w-3.5" />
          Desglose
        </Button>
      </DirectSalesDetailsDialog>
    );
  }

  const handleStatusUpdate = (updates: Partial<Pick<DashboardRow, 'paymentStatus' | 'deliveryStatus' | 'liquidationPaymentMethod' | 'preparationStatus'>>) => {
    startTransition(async () => {
        try {
            await updateOrderStatus(order.id, updates);
            toast({
                title: "Éxito",
                description: "El estado del pedido ha sido actualizado.",
            });
        } catch (e) {
            console.error(e);
            toast({
                title: "Error",
                description: "No se pudo actualizar el estado del pedido.",
                variant: "destructive",
            });
        }
    });
  };

  const handleDelete = () => {
    startTransition(async () => {
        try {
            await deleteOrder(order.id);
            toast({
                title: "Pedido eliminado",
                description: "El pedido ha sido eliminado de la base de datos.",
            });
        } catch (e) {
            console.error(e);
             toast({
                title: "Error",
                description: "No se pudo eliminar el pedido.",
                variant: "destructive",
            });
        }
    });
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="h-8 w-8 p-0">
            <span className="sr-only">Abrir menú</span>
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuLabel>Acciones</DropdownMenuLabel>
          
          <OrderDetailsDialog order={order}>
            <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
                <Eye className="mr-2 h-4 w-4" /> Ver Detalles
            </DropdownMenuItem>
          </OrderDetailsDialog>

          <DropdownMenuSeparator />
          <DropdownMenuLabel className="text-xs font-normal">Estado de Preparación</DropdownMenuLabel>
          <DropdownMenuItem onClick={() => handleStatusUpdate({ preparationStatus: "prepared" })} disabled={order.preparationStatus === 'prepared' || isPending}>
              <ChefHat className="mr-2 h-4 w-4" /> Marcar como Preparada
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => handleStatusUpdate({ preparationStatus: "in-oven" })} disabled={order.preparationStatus === 'in-oven' || isPending}>
              <CookingPot className="mr-2 h-4 w-4" /> Marcar como en Horno
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => handleStatusUpdate({ preparationStatus: "not-prepared" })} disabled={order.preparationStatus === 'not-prepared' || isPending}>
              <Cake className="mr-2 h-4 w-4" /> Marcar como No Preparada
          </DropdownMenuItem>
          <DropdownMenuSeparator />

          <DropdownMenuLabel className="text-xs font-normal">Estado de Pago</DropdownMenuLabel>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger disabled={order.paymentStatus === 'paid' || isPending}>
              <CheckCircle className="mr-2 h-4 w-4" /> Marcar como Pagado
            </DropdownMenuSubTrigger>
            <DropdownMenuPortal>
              <DropdownMenuSubContent>
                <DropdownMenuLabel>Liquidar con:</DropdownMenuLabel>
                <DropdownMenuItem asChild>
                    <Link href={`/payment/${order.id}`}>
                        <Banknote className="mr-2 h-4 w-4" /> Efectivo
                    </Link>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleStatusUpdate({ paymentStatus: 'paid', liquidationPaymentMethod: 'transferencia' })}>
                  <Smartphone className="mr-2 h-4 w-4" /> Transferencia
                </DropdownMenuItem>
              </DropdownMenuSubContent>
            </DropdownMenuPortal>
          </DropdownMenuSub>
          
          <DropdownMenuSeparator />
          <DropdownMenuLabel className="text-xs font-normal">Estado de Entrega</DropdownMenuLabel>
          <DropdownMenuItem onClick={() => handleStatusUpdate({ deliveryStatus: "delivered" })} disabled={order.deliveryStatus === 'delivered' || isPending}>
              <Truck className="mr-2 h-4 w-4" /> Marcar como Entregado
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => handleStatusUpdate({ deliveryStatus: "pending" })} disabled={order.deliveryStatus === 'pending' || isPending}>
              <Package className="mr-2 h-4 w-4" /> Marcar como Pendiente
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          
          <DropdownMenuItem 
              onClick={handleDelete}
              className="text-red-600 focus:text-red-600 focus:bg-red-50"
          >
              <Trash2 className="mr-2 h-4 w-4" /> Eliminar
          </DropdownMenuItem>
          
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
};


export const columns: ColumnDef<DashboardRow>[] = [
  {
    accessorKey: "clientName",
    header: "Pedido a nombre de",
    cell: ({ row }) => {
      const item = row.original;
      if (item.isDirectSaleGroup) {
        return (
          <div className="flex items-center gap-2">
            <Store className="h-4 w-4 text-primary shrink-0" />
            <div className="flex flex-col">
              <span className="font-semibold">{item.clientName}</span>
              <Badge variant="secondary" className="w-fit text-[10px] px-1.5 py-0 mt-0.5">
                Venta Directa
              </Badge>
            </div>
          </div>
        );
      }
      return (
        <div className="flex items-center gap-2">
          <User className="h-4 w-4 text-muted-foreground" />
          <span className="font-medium">{item.clientName}</span>
        </div>
      );
    }
  },
  {
    accessorKey: "size",
    header: "Tamaño",
    cell: ({ row }) => {
      const item = row.original;
      if (item.isDirectSaleGroup) {
        return <span className="text-xs font-semibold">{item.sizeSummaryLabel}</span>;
      }
      return <span className="capitalize">{item.size}</span>;
    },
  },
  {
    accessorKey: "filling",
    header: "Relleno",
    cell: ({ row }) => {
        const order = row.original;
        if (order.isDirectSaleGroup) {
          const summary = summarizeDirectSales(order.directSalesItems ?? []);
          return (
            <div className="flex items-center gap-1.5">
              <span className="flex items-center gap-0.5 shrink-0">
                {summary.flavorsPresent.map((key) => (
                  <span
                    key={key}
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: FLAVOR_THEMES[key].hex }}
                    title={FLAVOR_THEMES[key].label}
                  />
                ))}
              </span>
              <span className="text-xs font-medium">{order.fillingSummaryLabel}</span>
            </div>
          );
        }
        const flavors = detectOrderFlavors(order);
        return (
            <div className="flex flex-col">
                <div className="flex items-center gap-1.5">
                    <span className="flex items-center gap-0.5 shrink-0">
                        {flavors.map((key) => (
                            <span
                                key={key}
                                className="h-2.5 w-2.5 rounded-full"
                                style={{ backgroundColor: FLAVOR_THEMES[key].hex }}
                                title={FLAVOR_THEMES[key].label}
                            />
                        ))}
                    </span>
                    <span className="capitalize font-medium">{order.filling === 'custom' ? 'Personalizado' : order.filling}</span>
                </div>
                {order.filling === 'custom' && <span className="text-xs text-muted-foreground truncate max-w-xs pl-4">{order.customFillingNotes}</span>}
            </div>
        )
    }
  },
  {
    accessorKey: "totalCost",
    header: ({ column }) => {
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          className="text-right w-full justify-end p-0 hover:bg-transparent"
        >
          Costo Total
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      );
    },
    cell: ({ row }) => {
      const amount = parseFloat(row.getValue("totalCost"));
      const extraCost = row.original.extraCost || 0;
      return (
        <div className="text-right font-medium flex flex-col items-end">
          <span>{formatCurrency(amount)}</span>
          {extraCost > 0 && (
            <span className="text-[11px] font-normal text-amber-700">
              Incl. +{formatCurrency(extraCost)} extra
            </span>
          )}
        </div>
      );
    },
  },
  {
    accessorKey: "paymentStatus",
    header: "Pago",
    cell: ({ row }) => <StatusBadge status={row.original.paymentStatus} type="payment" />,
  },
  {
    accessorKey: "deliveryStatus",
    header: "Entrega",
    cell: ({ row }) => <StatusBadge status={row.original.deliveryStatus} type="delivery" />,
  },
  {
    accessorKey: "preparationStatus",
    header: "Preparación",
    cell: ({ row }) => <StatusBadge status={row.original.preparationStatus} type="preparation" />,
  },
  {
    accessorKey: "deliveryDate",
    header: ({ column }) => {
        return (
          <Button
            variant="ghost"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            className="p-0 hover:bg-transparent"
          >
            Fecha y Hora Entrega
            <ArrowUpDown className="ml-2 h-4 w-4" />
          </Button>
        );
      },
    cell: ({ row }) => {
      const order = row.original;
      if (order.isDirectSaleGroup) {
        return (
          <div className="flex flex-col">
            <span className="font-medium">{format(new Date(order.deliveryDate), 'PPP', { locale: es })}</span>
            <span className="text-xs text-muted-foreground">{order.deliveryTime}</span>
          </div>
        );
      }
      const isDelayed = new Date(order.deliveryDate) < startOfToday() && order.deliveryStatus === 'pending';
      return (
          <div className="flex flex-col">
              <span className="font-medium">{format(new Date(order.deliveryDate), 'PPP', { locale: es })}</span>
              <span className="text-xs text-muted-foreground">{order.deliveryTime}</span>
              {isDelayed && (
                <Badge variant="outline" className="mt-1 w-fit bg-yellow-100 text-yellow-800 border-yellow-300">
                  <AlertTriangle className="mr-1 h-3 w-3" />
                  Retraso
                </Badge>
              )}
          </div>
      );
    }
  },
  {
    id: "actions",
    cell: ActionsCell,
  },
];
