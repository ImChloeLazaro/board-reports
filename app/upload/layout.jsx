import { SidebarProvider } from "@/components/ui/sidebar"
import { AppSidebar } from "@/components/app-sidebar"
import NavigationHeader from "@/components/navigation-header";

export const metadata = {
  title: "Uploads",
};

export default function UploadLayout({ children }) {
  return (
    <SidebarProvider>
      <AppSidebar />
      <main className="flex flex-col w-full h-screen overflow-hidden">
        <NavigationHeader />
        <div className="flex-1 overflow-hidden p-3">
          {children}
        </div>
      </main>
    </SidebarProvider>
  );
}
