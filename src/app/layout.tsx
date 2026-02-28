import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/contexts/AuthContext";
import { WorkspaceProvider } from "@/contexts/WorkspaceContext";
import { Toaster } from "react-hot-toast";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "BeEconomy - Sistema de Fluxo de Caixa",
  description: "Sistema completo para controle de fluxo de caixa pessoal e empresarial",
  icons: {
    icon: [
      { url: '/beenance.ico', sizes: '16x16', type: 'image/x-icon' },
      { url: '/beenance.ico', sizes: '32x32', type: 'image/x-icon' },
      { url: '/beenance.ico', sizes: '48x48', type: 'image/x-icon' },
      { url: '/beenancial.png', sizes: '192x192', type: 'image/png' },
      { url: '/beenancial.png', sizes: '512x512', type: 'image/png' },
    ],
    shortcut: '/beenance.ico',
    apple: [
      { url: '/beenancial.png', sizes: '180x180', type: 'image/png' },
    ],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <head>
        <link rel="icon" href="/beenance.ico" sizes="16x16" type="image/x-icon" />
        <link rel="icon" href="/beenance.ico" sizes="32x32" type="image/x-icon" />
        <link rel="icon" href="/beenance.ico" sizes="48x48" type="image/x-icon" />
        <link rel="apple-touch-icon" href="/beenancial.png" sizes="180x180" />
        <meta name="msapplication-TileImage" content="/beenancial.png" />
        <meta name="msapplication-TileColor" content="#1e293b" />
      </head>
      <body className={`${inter.variable} font-sans antialiased`}>
        <AuthProvider>
          <WorkspaceProvider>
            {children}
            <Toaster
              position="top-right"
              toastOptions={{
                duration: 4000,
                style: {
                  background: '#363636',
                  color: '#fff',
                },
              }}
            />
          </WorkspaceProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
