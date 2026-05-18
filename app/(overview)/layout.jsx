import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
import { AppSidebar } from "@/components/app-sidebar"
import NavigationHeader from "@/components/navigation-header";
export const metadata = {
    title: "Dashboard",
};

export default function RootLayout({ children }) {
    return (
        <SidebarProvider>
            <AppSidebar />
            <main className="w-full">
                <NavigationHeader />
                {children}
            </main>
        </SidebarProvider>
    );
}
