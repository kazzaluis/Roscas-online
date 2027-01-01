
'use client';

import { useState, useEffect, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { getOrderById, updateOrderStatus } from '@/lib/data';
import type { Order } from '@/lib/definitions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { ArrowLeft, CheckCircle } from 'lucide-react';
import Link from 'next/link';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"


import { useToast } from '@/hooks/use-toast';

const formatCurrency = (amount: number) => new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(amount);

export default function PaymentPage() {
  const params = useParams();
  const router = useRouter();
  const orderId = params.orderId as string;
  const { toast } = useToast();
  
  const [order, setOrder] = useState<Order | null>(null);
  const [amountReceived, setAmountReceived] = useState<number | string>('');
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!orderId) {
      setIsLoading(false);
      return;
    }

    let active = true;
    setIsLoading(true);
    getOrderById(orderId)
      .then((foundOrder) => {
        if (active) {
          setOrder(foundOrder ?? null);
        }
      })
      .catch((error) => {
        console.error('Failed to fetch order', error);
        if (active) {
          toast({
            title: 'Error',
            description: 'No se pudo cargar el pedido desde Firebase.',
            variant: 'destructive',
          });
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [orderId, toast]);

  const remainingBalance = useMemo(() => {
    if (!order) return 0;
    return order.totalCost - order.initialDeposit;
  }, [order]);

  const changeToGive = useMemo(() => {
    const received = typeof amountReceived === 'string' ? parseFloat(amountReceived) : amountReceived;
    if (isNaN(received) || received < remainingBalance) {
      return 0;
    }
    return received - remainingBalance;
  }, [amountReceived, remainingBalance]);

  const handlePayment = async () => {
    if (!order) return;
    setIsSubmitting(true);
    try {
      await updateOrderStatus(order.id, {
        paymentStatus: 'paid',
        liquidationPaymentMethod: 'efectivo',
      });
      setPaymentSuccess(true);
    } catch (error) {
      console.error("Failed to update order status", error);
      toast({
        title: 'Error',
        description: 'No se pudo registrar el pago en Firebase.',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
        <div className="flex min-h-screen w-full items-center justify-center bg-muted/40">
            <p>Cargando pedido...</p>
        </div>
    );
  }

  if (!order) {
    return (
        <div className="flex min-h-screen w-full flex-col items-center justify-center bg-muted/40 gap-4">
            <h1 className="text-2xl font-bold">Pedido no encontrado</h1>
            <p>El ID del pedido no es válido o el pedido no existe.</p>
            <Button asChild>
                <Link href="/"><ArrowLeft className="mr-2 h-4 w-4" />Volver al panel</Link>
            </Button>
        </div>
    );
  }

  if (order.paymentStatus === 'paid') {
     return (
        <div className="flex min-h-screen w-full flex-col items-center justify-center bg-muted/40 gap-4">
            <CheckCircle className="h-16 w-16 text-green-500" />
            <h1 className="text-2xl font-bold">Este pedido ya ha sido pagado</h1>
            <p>No hay saldo pendiente para el pedido de {order.clientName}.</p>
            <Button asChild>
                <Link href="/"><ArrowLeft className="mr-2 h-4 w-4" />Volver al panel</Link>
            </Button>
        </div>
    );
  }

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-muted/40 p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-2xl font-headline">Liquidar Pedido</CardTitle>
          <CardDescription>
            Pedido a nombre de <span className="font-semibold">{order.clientName}</span> (ID: {order.id})
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-6">
          <div className="space-y-2 text-center">
            <Label className="text-sm text-muted-foreground">Saldo Pendiente</Label>
            <p className="text-5xl font-bold tracking-tighter">{formatCurrency(remainingBalance)}</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="amount-received" className="text-lg">¿Con cuánto te pagan?</Label>
            <Input
              id="amount-received"
              type="number"
              placeholder="Ej. 500"
              value={amountReceived}
              onChange={(e) => setAmountReceived(e.target.value)}
              className="text-center text-2xl h-14"
              autoFocus
            />
          </div>
          {changeToGive > 0 && (
            <div className="space-y-2 text-center bg-accent/50 p-4 rounded-md">
                <Label className="text-sm text-muted-foreground">Cambio a devolver</Label>
                <p className="text-4xl font-bold text-primary">{formatCurrency(changeToGive)}</p>
            </div>
          )}
        </CardContent>
        <CardFooter className="flex justify-between gap-2">
           <Button variant="outline" asChild>
                <Link href="/"><ArrowLeft className="mr-2 h-4 w-4" />Regresar</Link>
            </Button>
          <Button 
            onClick={handlePayment} 
            disabled={isSubmitting || Number(amountReceived) < remainingBalance}
            className="flex-grow"
          >
            {isSubmitting ? 'Procesando...' : 'Liquidar Pago'}
          </Button>
        </CardFooter>
      </Card>

      <AlertDialog open={paymentSuccess}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¡Pago Exitoso!</AlertDialogTitle>
            <AlertDialogDescription>
              El pedido ha sido marcado como pagado. El cambio a devolver es de {formatCurrency(changeToGive)}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction onClick={() => router.push('/')}>
              Volver al Panel de Pedidos
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
