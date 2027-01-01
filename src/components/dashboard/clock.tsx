"use client";

import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';

export function Clock() {
  const [time, setTime] = useState<Date | null>(null);

  useEffect(() => {
    // Set time on mount to ensure it's client-side only
    setTime(new Date());
    
    const timerId = setInterval(() => {
      setTime(new Date());
    }, 1000);
    return () => clearInterval(timerId);
  }, []);

  if (!time) {
    return (
        <div className="flex items-center gap-2 font-mono text-sm font-semibold text-foreground">
            <span>Cargando...</span>
        </div>
    );
  }

  return (
    <div className="flex items-center gap-2 font-mono text-sm font-semibold text-foreground">
      <span>{format(time, 'PPP', { locale: es })}</span>
      <span>|</span>
      <span>{format(time, 'HH:mm:ss')}</span>
    </div>
  );
}
