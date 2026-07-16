import { SidebarProvider } from "@/components/ui/sidebar"
import { AppSidebar } from "@/components/app-sidebar"
import NavigationHeader from "@/components/navigation-header";
import QueryProvider from "@/components/query-provider";

export const metadata = {
  title: "Uploads",
};

export default function UploadLayout({ children }) {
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
