'use client';

import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { FirestoreErrorInfo } from '@/lib/firestore-errors';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  firestoreInfo: FirestoreErrorInfo | null;
}

export class FirebaseErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      firestoreInfo: null,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let parsedInfo: FirestoreErrorInfo | null = null;
    try {
      const candidate = JSON.parse(error.message) as FirestoreErrorInfo;
      if (candidate && typeof candidate.operationType === 'string' && 'authInfo' in candidate) {
        parsedInfo = candidate;
      }
    } catch {
      parsedInfo = null;
    }

    return {
      hasError: true,
      errorMessage: parsedInfo?.error || error.message || 'Ocurrió un error inesperado.',
      firestoreInfo: parsedInfo,
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen w-full items-center justify-center bg-muted/40 p-4">
          <div className="w-full max-w-md rounded-xl border bg-card p-6 shadow-sm space-y-4 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h2 className="font-headline text-xl font-bold">
                Error al conectar con la base de datos
              </h2>
              <p className="text-sm text-muted-foreground">
                No se pudo completar la operación en Firestore.
              </p>
            </div>
            <div className="rounded-md bg-muted p-3 text-left text-xs text-muted-foreground break-words space-y-1">
              <p className="font-medium text-foreground">{this.state.errorMessage}</p>
              {this.state.firestoreInfo && (
                <p>
                  Operación: {this.state.firestoreInfo.operationType} · Ruta:{' '}
                  {this.state.firestoreInfo.path ?? 'desconocida'}
                </p>
              )}
            </div>
            <Button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full gap-2"
            >
              <RefreshCw className="h-4 w-4" />
              Reintentar
            </Button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
