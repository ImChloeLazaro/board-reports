import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
import { AppSidebar } from "@/components/app-sidebar"
import NavigationHeader from "@/components/navigation-header";
import QueryProvider from "@/components/query-provider";
export const metadata = {
    title: "Dashboard",
};

export default function RootLayout({ children }) {
    return (
        <SidebarProvider>
            <AppSidebar />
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
