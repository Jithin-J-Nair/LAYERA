import './globals.css';
import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'LAYERA — Explore reality. Layer by layer.', description: 'Spatial intelligence for complex places.' };
export default function RootLayout({children}:{children:React.ReactNode}) { return <html lang="en"><body>{children}</body></html>; }
