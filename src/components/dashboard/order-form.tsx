"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useState, useTransition, useMemo, useEffect } from "react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { CalendarIcon, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { getFillingSuggestionsAction } from "@/lib/actions";
import { addOrder } from "@/lib/data";
import { DEFAULT_SETTINGS, subscribeToSettings } from "@/lib/settings";
import { orderSchema } from "@/lib/schemas";
import type { AppSettings, OrderSize, PaymentStatus } from "@/lib/definitions";

type OrderFormValues = z.infer<typeof orderSchema>;

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(amount);

export default function OrderForm() {
  const [isPending, startTransition] = useTransition();
  const [isSuggesting, startSuggestionTransition] = useTransition();
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const { toast } = useToast();

  const form = useForm<OrderFormValues>({
    resolver: zodResolver(orderSchema),
    defaultValues: {
      clientName: "",
      size: "mediana",
      filling: "queso con nutela",
      customFillingNotes: "",
      contactPhone: "",
      deliveryTime: "",
      initialDeposit: 0,
      extraCost: 0,
      extraCostNotes: "",
      observations: "",
    },
  });

  useEffect(() => {
    form.setValue("deliveryDate", new Date());
    const unsubscribe = subscribeToSettings((nextSettings) => {
      setSettings(nextSettings);
      const currentSlot = form.getValues("deliveryTime");
      if (currentSlot && !nextSettings.deliveryTimeSlots.includes(currentSlot)) {
        form.setValue("deliveryTime", "");
      }
    });
    return () => {
      unsubscribe();
    };
  }, [form]);

  const selectedSize = form.watch("size");
  const selectedFilling = form.watch("filling");
  const extraCostInput = form.watch("extraCost");

  const baseCost = useMemo(
    () => settings.prices[selectedSize as OrderSize] ?? 0,
    [selectedSize, settings.prices]
  );

  const extraCostAmount = useMemo(() => {
    const num = Number(extraCostInput);
    if (!Number.isFinite(num) || num <= 0) return 0;
    return Math.min(100000, num);
  }, [extraCostInput]);

  const totalCost = useMemo(() => baseCost + extraCostAmount, [baseCost, extraCostAmount]);

  function onSubmit(data: OrderFormValues) {
    startTransition(async () => {
      try {
        const { size, initialDeposit, extraCost, extraCostNotes, ...rest } = data;
        const cleanExtraCost =
          Number.isFinite(Number(extraCost)) && Number(extraCost) > 0
            ? Math.min(100000, Number(extraCost))
            : 0;
        const computedTotal = (settings.prices[size as OrderSize] ?? 0) + cleanExtraCost;

        let paymentStatus: PaymentStatus = "unpaid";
        if (initialDeposit >= computedTotal && computedTotal > 0) {
          paymentStatus = "paid";
        } else if (initialDeposit > 0) {
          paymentStatus = "anticipo";
        }

        await addOrder({
          ...rest,
          size,
          initialDeposit,
          extraCost: cleanExtraCost,
          extraCostNotes: cleanExtraCost > 0 ? extraCostNotes : undefined,
          totalCost: computedTotal,
          paymentStatus,
          deliveryStatus: "pending",
        });

        form.reset({
          clientName: "",
          size: "mediana",
          filling: "queso con nutela",
          customFillingNotes: "",
          contactPhone: "",
          deliveryTime: "",
          initialDeposit: 0,
          extraCost: 0,
          extraCostNotes: "",
          observations: "",
          deliveryDate: new Date(),
          paymentMethod: undefined,
        });
        setSuggestions([]);
        toast({
          title: "Pedido guardado",
          description: "El pedido se registró correctamente en la base de datos.",
        });
      } catch (error) {
        console.error(error);
        toast({
          title: "Error",
          description: "Algo salió mal al guardar el pedido en Firebase.",
          variant: "destructive",
        });
      }
    });
  }

  const handleGetSuggestions = () => {
    startSuggestionTransition(async () => {
      setSuggestions([]);
      const result = await getFillingSuggestionsAction({
        size: selectedSize as OrderSize,
        currentFilling: selectedFilling,
      });
      if (result.error) {
        toast({
          title: "Error de Sugerencia IA",
          description: result.error,
          variant: "destructive",
        });
      } else if (result.suggestions) {
        setSuggestions(result.suggestions);
        if (result.suggestions.length > 0) {
          toast({
            title: "¡Sugerencias Listas!",
            description: "La IA ha sugerido algunos rellenos populares.",
          });
        } else {
          toast({
            title: "Sin Sugerencias",
            description: "La IA no pudo encontrar sugerencias para esta combinación.",
          });
        }
      }
    });
  };

  const setAsPaid = () => {
    form.setValue("initialDeposit", totalCost, { shouldValidate: true });
  };

  const setSuggestedDeposit = () => {
    const pct = settings.suggestedDepositPercent;
    if (pct > 0) {
      form.setValue("initialDeposit", Math.round((totalCost * pct) / 100), {
        shouldValidate: true,
      });
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <FormField
          control={form.control}
          name="clientName"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Pedido a nombre de</FormLabel>
              <FormControl>
                <Input placeholder="Ej. Juan Pérez" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="size"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Tamaño</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Selecciona un tamaño" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="chica">Chica</SelectItem>
                    <SelectItem value="mediana">Mediana</SelectItem>
                    <SelectItem value="grande">Grande</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          <div className="flex flex-col justify-end">
            <p className="text-sm font-medium text-muted-foreground">Costo Total</p>
            <p className="font-headline text-2xl font-semibold">
              {formatCurrency(totalCost)}
            </p>
            {extraCostAmount > 0 && (
              <p className="text-xs text-muted-foreground">
                Base {formatCurrency(baseCost)} + Extra {formatCurrency(extraCostAmount)}
              </p>
            )}
          </div>
        </div>

        <FormField
          control={form.control}
          name="filling"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Relleno</FormLabel>
              <div className="flex items-center gap-2">
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Selecciona un relleno" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="queso con nutela">Queso con Nutela</SelectItem>
                    <SelectItem value="queso con zarza">Queso con Zarza</SelectItem>
                    <SelectItem value="tradicional (ate)">Tradicional (Ate)</SelectItem>
                    <SelectItem value="custom">Personalizado</SelectItem>
                  </SelectContent>
                </Select>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={handleGetSuggestions}
                      disabled={isSuggesting}
                      aria-label="Obtener sugerencias de IA"
                    >
                      <Sparkles className={cn("h-4 w-4", isSuggesting && "animate-spin")} />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-80">
                    <div className="grid gap-4">
                      <div className="space-y-2">
                        <h4 className="font-medium leading-none">Sugerencias de Relleno</h4>
                        <p className="text-sm text-muted-foreground">
                          Basado en pedidos populares para este tamaño.
                        </p>
                      </div>
                      {suggestions.length > 0 ? (
                        <ul className="grid gap-2">
                          {suggestions.map((s, i) => (
                            <li
                              key={i}
                              className="text-sm font-medium p-2 bg-accent/50 rounded-md"
                            >
                              {s}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-sm text-muted-foreground">
                          {isSuggesting
                            ? "Pensando..."
                            : "No hay sugerencias disponibles. Prueba un tamaño diferente."}
                        </p>
                      )}
                    </div>
                  </PopoverContent>
                </Popover>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />

        {selectedFilling === "custom" && (
          <FormField
            control={form.control}
            name="customFillingNotes"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Notas de Relleno Personalizado</FormLabel>
                <FormControl>
                  <Textarea placeholder="Describe el relleno personalizado..." {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="extraCost"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Costo Extra (MXN)</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min="0"
                    step="1"
                    placeholder="0.00"
                    {...field}
                    value={field.value ?? ""}
                    onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="extraCostNotes"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Detalle de Extra (Opcional)</FormLabel>
                <FormControl>
                  <Input
                    placeholder="Ej. Muñequitos, caja especial..."
                    maxLength={300}
                    {...field}
                    value={field.value ?? ""}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="deliveryDate"
            render={({ field }) => (
              <FormItem className="flex flex-col">
                <FormLabel>Fecha de Entrega</FormLabel>
                <Popover>
                  <PopoverTrigger asChild>
                    <FormControl>
                      <Button
                        variant={"outline"}
                        className={cn(
                          "w-full pl-3 text-left font-normal",
                          !field.value && "text-muted-foreground"
                        )}
                      >
                        {field.value ? (
                          format(field.value, "PPP", { locale: es })
                        ) : (
                          <span>Elige una fecha</span>
                        )}
                        <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                      </Button>
                    </FormControl>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={field.value}
                      onSelect={field.onChange}
                      disabled={(date) =>
                        date < new Date(new Date().setHours(0, 0, 0, 0))
                      }
                      initialFocus
                      locale={es}
                    />
                  </PopoverContent>
                </Popover>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="deliveryTime"
            render={({ field }) => (
              <FormItem className="flex flex-col">
                <FormLabel>Horario de Entrega</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Elige un horario" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {settings.deliveryTimeSlots.map((slot) => (
                      <SelectItem key={slot} value={slot}>
                        {slot}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="contactPhone"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Teléfono de Contacto</FormLabel>
              <FormControl>
                <Input type="tel" placeholder="555-123-4567" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="initialDeposit"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Depósito Inicial</FormLabel>
              <div className="flex items-center gap-2">
                <FormControl>
                  <Input
                    type="number"
                    placeholder="0.00"
                    {...field}
                    value={field.value ?? ""}
                    onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                  />
                </FormControl>
                {settings.suggestedDepositPercent > 0 &&
                  settings.suggestedDepositPercent < 100 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={setSuggestedDeposit}
                      className="shrink-0"
                    >
                      {settings.suggestedDepositPercent}%
                    </Button>
                  )}
                <Button
                  type="button"
                  variant="outline"
                  onClick={setAsPaid}
                  className="shrink-0"
                >
                  Pagado
                </Button>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="paymentMethod"
          render={({ field }) => (
            <FormItem className="space-y-3">
              <FormLabel>Método de Pago (Anticipo)</FormLabel>
              <FormControl>
                <RadioGroup
                  onValueChange={field.onChange}
                  value={field.value ?? ""}
                  className="flex flex-row space-x-4"
                >
                  <FormItem className="flex items-center space-x-3 space-y-0">
                    <FormControl>
                      <RadioGroupItem value="efectivo" />
                    </FormControl>
                    <FormLabel className="font-normal">Efectivo</FormLabel>
                  </FormItem>
                  <FormItem className="flex items-center space-x-3 space-y-0">
                    <FormControl>
                      <RadioGroupItem value="transferencia" />
                    </FormControl>
                    <FormLabel className="font-normal">Transferencia</FormLabel>
                  </FormItem>
                </RadioGroup>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="observations"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Observaciones</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Notas adicionales sobre el pedido..."
                  {...field}
                  value={field.value ?? ""}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button type="submit" className="w-full" disabled={isPending}>
          {isPending ? "Creando Pedido..." : "Crear Pedido"}
        </Button>
      </form>
    </Form>
  );
}
