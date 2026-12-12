import ChatWidget from '@/components/chat/ChatWidget';
import RegisterServiceWorker from '@/components/pwa/RegisterServiceWorker';
import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Providers } from './providers';

export const metadata: Metadata = {
    title: 'F1 Pitwall — Race Intelligence',
    description: 'Formula 1 championship standings, race analysis and telemetry.',
    applicationName: 'F1 Pitwall',
    appleWebApp: {
        capable: true,
        title: 'Pitwall',
        statusBarStyle: 'black-translucent',
    },
};

export const viewport: Viewport = {
    width: 'device-width',
    initialScale: 1,
    viewportFit: 'cover',
    themeColor: '#09090b',
};

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang='en' className='h-full antialiased'>
            <body className='min-h-full flex flex-col'>
                <Providers>{children}</Providers>
                <ChatWidget />
                <RegisterServiceWorker />
            </body>
        </html>
    );
}
