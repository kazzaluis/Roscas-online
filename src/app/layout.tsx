import type {Metadata} from 'next';
import './globals.css';
import { Toaster } from "@/components/ui/toaster";
import { FirebaseErrorBoundary } from "@/components/firebase-error-boundary";

export const metadata: Metadata = {
  title: 'Panel de El mundo de Cioccolatini',
  description: 'Gestiona los pedidos de El mundo de Cioccolatini.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;700&family=Lato:wght@400;700&display=swap" rel="stylesheet" />
      </head>
      <body className="font-body antialiased">
        <FirebaseErrorBoundary>{children}</FirebaseErrorBoundary>
        <Toaster />
      </body>
    </html>
  );
}
