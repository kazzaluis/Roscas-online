
'use client';

import { useState, Suspense, useEffect } from 'react';
import OrderForm from '@/components/dashboard/order-form';
import OrderDashboard from '@/components/dashboard/order-dashboard';
import { Skeleton } from '@/components/ui/skeleton';
import { Clock } from '@/components/dashboard/clock';
import { Logo } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { LayoutPanelLeft, Settings } from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { SettingsDialog } from '@/components/dashboard/settings-dialog';
import { DEFAULT_SETTINGS, subscribeToSettings } from '@/lib/settings';
import type { AppSettings } from '@/lib/definitions';


export default function Home() {
  const [greeting, setGreeting] = useState("Cargando saludo...");
  const [isFormVisible, setIsFormVisible] = useState(true);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [settingsError, setSettingsError] = useState<Error | null>(null);

  if (settingsError) {
    throw settingsError;
  }

  useEffect(() => {
    const updateGreeting = (nameInput: string) => {
      const hour = new Date().getHours();
      const name = nameInput || DEFAULT_SETTINGS.greetingName;
      if (hour < 12) {
        setGreeting(`Buenos días, ${name}.`);
      } else if (hour < 19) {
        setGreeting(`Buenas tardes, ${name}.`);
      } else {
        setGreeting(`Buenas noches, ${name}.`);
      }
    };

    updateGreeting(DEFAULT_SETTINGS.greetingName);

    const unsubscribe = subscribeToSettings(
      (current) => {
        setSettings(current);
        updateGreeting(current.greetingName);
      },
      (err) => {
        setSettingsError(err);
      }
    );

    return () => {
      unsubscribe();
    };
  }, []);

  const toggleFormVisibility = () => {
    setIsFormVisible(!isFormVisible);
  };

  return (
    <div className="flex min-h-screen w-full flex-col bg-muted/40">
      <header className="sticky top-0 z-10 flex h-20 items-center gap-4 border-b bg-background/95 px-4 backdrop-blur md:px-6">
        <Logo className="h-16 w-16" />
        <div className="flex flex-col">
          <h1 className="font-headline text-xl font-semibold text-foreground">
            {settings.brandName}
          </h1>
          <p className="text-sm text-muted-foreground">{settings.brandSubtitle}</p>
        </div>
        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <div className="hidden sm:flex flex-col items-end gap-1 mr-1">
            <p className="text-sm font-semibold text-muted-foreground text-right max-w-sm">{greeting}</p>
            <Clock />
          </div>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setIsSettingsOpen(true)}
                  aria-label="Configurar parámetros"
                >
                  <Settings className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>Parámetros y precios</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="outline" size="icon" onClick={toggleFormVisibility}>
                  <LayoutPanelLeft className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>{isFormVisible ? 'Ocultar formulario' : 'Mostrar formulario'}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </header>
      <SettingsDialog open={isSettingsOpen} onOpenChange={setIsSettingsOpen} />
      <main className={`flex flex-1 flex-col gap-4 p-4 md:gap-8 ${isFormVisible ? 'md:grid lg:grid-cols-3' : ''}`}>
        {isFormVisible && (
          <div className="flex flex-col gap-4 rounded-xl bg-card p-4 shadow-sm lg:col-span-1">
            <h2 className="font-headline text-lg font-bold">Nuevo Pedido</h2>
            <OrderForm />
          </div>
        )}
        <div className={`rounded-xl bg-card p-4 shadow-sm ${isFormVisible ? 'lg:col-span-2' : 'lg:col-span-3'}`}>
           <Suspense fallback={<DashboardSkeleton />}>
             <OrderDashboard />
           </Suspense>
        </div>
      </main>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="font-headline text-lg font-bold">Pedidos Actuales</h2>
        <div className="flex items-center gap-2">
          <Skeleton className="h-10 w-[240px]" />
          <Skeleton className="h-10 w-20" />
          <Skeleton className="h-10 w-36" />
        </div>
      </div>
      <div className="space-y-4">
        <div className="rounded-md border">
          <div className="divide-y divide-border">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="grid h-16 grid-cols-8 items-center px-4">
                <Skeleton className="h-6 w-20" />
                <Skeleton className="h-6 w-16" />
                <Skeleton className="h-6 w-32" />
                <Skeleton className="h-6 w-24" />
                <Skeleton className="h-6 w-20" />
                <Skeleton className="h-6 w-24" />
                <Skeleton className="h-6 w-20" />
                <Skeleton className="h-6 w-20" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
