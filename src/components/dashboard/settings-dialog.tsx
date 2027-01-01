'use client';

import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RotateCcw, Save, DollarSign, Factory, Store, Clock, Plus, Trash2 } from 'lucide-react';
import {
  DEFAULT_SETTINGS,
  getSettings,
  normalizeDeliveryTimeSlots,
  saveSettings,
} from '@/lib/settings';
import type { AppSettings } from '@/lib/definitions';
import { useToast } from '@/hooks/use-toast';

interface SettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SettingsDialog({ open, onOpenChange }: SettingsDialogProps) {
  const [formState, setFormState] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [newSlot, setNewSlot] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (!open) return;
    let active = true;
    setIsLoading(true);
    setNewSlot('');
    getSettings()
      .then((loaded) => {
        if (active) {
          setFormState(loaded);
        }
      })
      .catch((error) => {
        console.error(error);
        if (active) {
          toast({
            title: 'Error',
            description: 'No se pudieron cargar los parámetros desde Firebase.',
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
  }, [open, toast]);

  const handlePriceChange = (size: keyof AppSettings['prices'], value: string) => {
    const parsed = parseFloat(value);
    setFormState((prev) => ({
      ...prev,
      prices: {
        ...prev.prices,
        [size]: Number.isNaN(parsed) ? 0 : Math.max(0, parsed),
      },
    }));
  };

  const handleAddSlot = () => {
    const cleaned = newSlot.trim().slice(0, 50);
    if (!cleaned) return;
    if (formState.deliveryTimeSlots.includes(cleaned)) {
      toast({
        title: 'Horario duplicado',
        description: `El horario "${cleaned}" ya está en la lista.`,
        variant: 'destructive',
      });
      return;
    }
    if (formState.deliveryTimeSlots.length >= 24) {
      toast({
        title: 'Límite alcanzado',
        description: 'Puedes configurar hasta 24 horarios de entrega.',
        variant: 'destructive',
      });
      return;
    }
    setFormState((prev) => ({
      ...prev,
      deliveryTimeSlots: [...prev.deliveryTimeSlots, cleaned],
    }));
    setNewSlot('');
  };

  const handleUpdateSlot = (index: number, value: string) => {
    setFormState((prev) => {
      const next = [...prev.deliveryTimeSlots];
      next[index] = value.slice(0, 50);
      return { ...prev, deliveryTimeSlots: next };
    });
  };

  const handleRemoveSlot = (index: number) => {
    if (formState.deliveryTimeSlots.length <= 1) {
      toast({
        title: 'Mínimo requerido',
        description: 'Debe existir al menos un horario de entrega disponible.',
        variant: 'destructive',
      });
      return;
    }
    setFormState((prev) => ({
      ...prev,
      deliveryTimeSlots: prev.deliveryTimeSlots.filter((_, idx) => idx !== index),
    }));
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await saveSettings({
        ...formState,
        brandName: formState.brandName.trim() || DEFAULT_SETTINGS.brandName,
        brandSubtitle: formState.brandSubtitle.trim() || DEFAULT_SETTINGS.brandSubtitle,
        greetingName: formState.greetingName.trim() || DEFAULT_SETTINGS.greetingName,
        productionDaysAhead: Math.min(30, Math.max(1, Math.floor(Number(formState.productionDaysAhead) || 2))),
        suggestedDepositPercent: Math.min(100, Math.max(0, Number(formState.suggestedDepositPercent) || 0)),
        deliveryTimeSlots: normalizeDeliveryTimeSlots(formState.deliveryTimeSlots),
      });
      toast({
        title: 'Parámetros guardados',
        description: 'Precios, horarios y configuraciones sincronizados en Firebase.',
      });
      onOpenChange(false);
    } catch (error) {
      console.error(error);
      toast({
        title: 'Error',
        description: 'No se pudieron guardar los parámetros en Firebase.',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = () => {
    setFormState(DEFAULT_SETTINGS);
    setNewSlot('');
    toast({
      title: 'Valores restaurados',
      description: 'Presiona "Guardar Cambios" para aplicar los valores originales.',
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-headline text-2xl">Parámetros del Sistema</DialogTitle>
          <DialogDescription>
            Ajusta precios, horarios de entrega permitidos, anticipo sugerido, días del reporte de producción y datos del negocio.
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="prices" className="w-full pt-2">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="prices" className="flex items-center gap-1.5 text-xs sm:text-sm">
              <DollarSign className="h-4 w-4 shrink-0" />
              Precios
            </TabsTrigger>
            <TabsTrigger value="schedule" className="flex items-center gap-1.5 text-xs sm:text-sm">
              <Clock className="h-4 w-4 shrink-0" />
              Horarios
            </TabsTrigger>
            <TabsTrigger value="production" className="flex items-center gap-1.5 text-xs sm:text-sm">
              <Factory className="h-4 w-4 shrink-0" />
              Producción
            </TabsTrigger>
            <TabsTrigger value="business" className="flex items-center gap-1.5 text-xs sm:text-sm">
              <Store className="h-4 w-4 shrink-0" />
              Negocio
            </TabsTrigger>
          </TabsList>

          <TabsContent value="prices" className="space-y-4 pt-4">
            <div className="rounded-lg border bg-muted/30 p-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="price-chica">Rosca Chica (MXN)</Label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">$</span>
                    <Input
                      id="price-chica"
                      type="number"
                      min="0"
                      step="1"
                      value={formState.prices.chica}
                      onChange={(e) => handlePriceChange('chica', e.target.value)}
                      className="pl-7 font-semibold"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="price-mediana">Rosca Mediana (MXN)</Label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">$</span>
                    <Input
                      id="price-mediana"
                      type="number"
                      min="0"
                      step="1"
                      value={formState.prices.mediana}
                      onChange={(e) => handlePriceChange('mediana', e.target.value)}
                      className="pl-7 font-semibold"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="price-grande">Rosca Grande (MXN)</Label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">$</span>
                    <Input
                      id="price-grande"
                      type="number"
                      min="0"
                      step="1"
                      value={formState.prices.grande}
                      onChange={(e) => handlePriceChange('grande', e.target.value)}
                      className="pl-7 font-semibold"
                    />
                  </div>
                </div>
              </div>

              <div className="border-t pt-4 space-y-2">
                <Label htmlFor="suggested-deposit">Porcentaje de Anticipo Sugerido (%)</Label>
                <div className="flex items-center gap-3">
                  <Input
                    id="suggested-deposit"
                    type="number"
                    min="0"
                    max="100"
                    step="5"
                    value={formState.suggestedDepositPercent}
                    onChange={(e) =>
                      setFormState((prev) => ({
                        ...prev,
                        suggestedDepositPercent: Number(e.target.value),
                      }))
                    }
                    className="w-28 font-semibold"
                  />
                  <span className="text-xs text-muted-foreground">
                    Aparece como botón rápido en el formulario de nuevo pedido (ej. {formState.suggestedDepositPercent}% de una mediana = $
                    {Math.round((formState.prices.mediana * (formState.suggestedDepositPercent || 0)) / 100)}).
                  </span>
                </div>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="schedule" className="space-y-4 pt-4">
            <div className="rounded-lg border bg-muted/30 p-4 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="new-delivery-slot">Agregar nuevo horario de entrega</Label>
                <div className="flex items-center gap-2">
                  <Input
                    id="new-delivery-slot"
                    value={newSlot}
                    onChange={(e) => setNewSlot(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddSlot();
                      }
                    }}
                    placeholder="Ej. 3:00 PM o 11:00 AM - 12:00 PM"
                    maxLength={50}
                  />
                  <Button type="button" onClick={handleAddSlot} variant="secondary" className="shrink-0 gap-1.5">
                    <Plus className="h-4 w-4" />
                    Agregar
                  </Button>
                </div>
              </div>

              <div className="border-t pt-3 space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Horarios activos ({formState.deliveryTimeSlots.length})</Label>
                  <span className="text-xs text-muted-foreground">Edita o elimina cualquier horario</span>
                </div>
                <div className="max-h-52 overflow-y-auto space-y-2 pr-1">
                  {formState.deliveryTimeSlots.map((slot, index) => (
                    <div key={index} className="flex items-center gap-2">
                      <Input
                        value={slot}
                        onChange={(e) => handleUpdateSlot(index, e.target.value)}
                        maxLength={50}
                        aria-label={`Horario ${index + 1}`}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => handleRemoveSlot(index)}
                        aria-label={`Eliminar horario ${slot}`}
                        className="shrink-0 text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">
                  Solo estos horarios aparecerán disponibles al registrar un nuevo pedido.
                </p>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="production" className="space-y-4 pt-4">
            <div className="rounded-lg border bg-muted/30 p-4 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="production-days">Días mostrados en el Reporte de Producción</Label>
                <div className="flex items-center gap-3">
                  <Input
                    id="production-days"
                    type="number"
                    min="1"
                    max="30"
                    value={formState.productionDaysAhead}
                    onChange={(e) =>
                      setFormState((prev) => ({
                        ...prev,
                        productionDaysAhead: Number(e.target.value),
                      }))
                    }
                    className="w-28 font-semibold"
                  />
                  <span className="text-sm text-muted-foreground">
                    {formState.productionDaysAhead <= 1
                      ? 'Atrasados y Hoy'
                      : formState.productionDaysAhead === 2
                      ? 'Atrasados, Hoy y Mañana'
                      : `Atrasados + próximos ${formState.productionDaysAhead} días`}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Incluye siempre las roscas atrasadas sin preparar más las entregas de los próximos días configurados.
                </p>
              </div>

              <div className="border-t pt-4 space-y-2">
                <Label>Código de Colores de Sabores (Automático)</Label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div className="flex items-center gap-2 rounded-md border border-[#D9B8A3] bg-[#FDF6F0] px-2.5 py-2 text-[#5A2E17] font-medium">
                    <span className="h-3 w-3 rounded-full bg-[#6F3A1E]" />
                    Nutela
                  </div>
                  <div className="flex items-center gap-2 rounded-md border border-[#FDA4AF] bg-[#FFF1F2] px-2.5 py-2 text-[#9F1239] font-medium">
                    <span className="h-3 w-3 rounded-full bg-[#BE123C]" />
                    Zarza
                  </div>
                  <div className="flex items-center gap-2 rounded-md border border-[#86EFAC] bg-[#F0FDF4] px-2.5 py-2 text-[#166534] font-medium">
                    <span className="h-3 w-3 rounded-full bg-[#15803D]" />
                    Tradicional / Ate
                  </div>
                  <div className="flex items-center gap-2 rounded-md border border-[#C4B5FD] bg-[#F5F3FF] px-2.5 py-2 text-[#5B21B6] font-medium">
                    <span className="h-3 w-3 rounded-full bg-[#6D28D9]" />
                    Otro Pers.
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  En rellenos personalizados, se detectan automáticamente las palabras <strong>nutela</strong>, <strong>zarza</strong>, <strong>tradicional</strong> o <strong>ate</strong>.
                </p>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="business" className="space-y-4 pt-4">
            <div className="rounded-lg border bg-muted/30 p-4 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="brand-name">Nombre del Negocio</Label>
                <Input
                  id="brand-name"
                  value={formState.brandName}
                  onChange={(e) => setFormState((prev) => ({ ...prev, brandName: e.target.value }))}
                  placeholder="El mundo de Cioccolatini"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="brand-subtitle">Subtítulo</Label>
                <Input
                  id="brand-subtitle"
                  value={formState.brandSubtitle}
                  onChange={(e) => setFormState((prev) => ({ ...prev, brandSubtitle: e.target.value }))}
                  placeholder="Roscas Rellenas"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="greeting-name">Nombre para el Saludo</Label>
                <Input
                  id="greeting-name"
                  value={formState.greetingName}
                  onChange={(e) => setFormState((prev) => ({ ...prev, greetingName: e.target.value }))}
                  placeholder="Thalia"
                />
              </div>
            </div>
          </TabsContent>
        </Tabs>

        <DialogFooter className="flex flex-col-reverse sm:flex-row sm:justify-between gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={handleReset} disabled={isLoading || isSaving} className="gap-2">
            <RotateCcw className="h-4 w-4" />
            Restaurar
          </Button>
          <div className="flex gap-2 justify-end">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSaving}>
              Cancelar
            </Button>
            <Button type="button" onClick={handleSave} disabled={isLoading || isSaving} className="gap-2">
              <Save className="h-4 w-4" />
              {isSaving ? 'Guardando...' : 'Guardar Cambios'}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
