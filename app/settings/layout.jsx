import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
import { AppSidebar } from "@/components/app-sidebar"
import NavigationHeader from "@/components/navigation-header";
import QueryProvider from "@/components/query-provider";
import { PageViewLogger } from "@/components/page-view-logger";
import { isAdmin } from "@/lib/auth-role";

export const metadata = {
    title: "Settings",
};

export default async function RootLayout({ children }) {
    const admin = await isAdmin();
    return (
        <SidebarProvider>
            <PageViewLogger />
            <AppSidebar isAdmin={admin} />
            <main className="flex flex-col w-full h-screen overflow-hidden">
                <NavigationHeader /> 
                <div className="flex-1 overflow-hidden p-3 text-sm">
                    <QueryProvider>
                        {children}
                    </QueryProvider>
                </div>
            </main>
        </SidebarProvider>
    );
}
