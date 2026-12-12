import Footer from '@/components/layout/Footer';
import MobileNav from '@/components/layout/MobileNav';
import Topbar from '@/components/layout/Topbar';
import { CONTENT_WIDTH } from '@/lib/layout';

export default function AppLayout({ children }: { children: React.ReactNode }) {
    return (
        <main className='min-h-screen flex flex-col pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0'>
            <Topbar />

            <div className={`min-w-0 w-full ${CONTENT_WIDTH} mx-auto flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-9`}>{children}</div>

            <Footer />
            <MobileNav />
        </main>
    );
}
