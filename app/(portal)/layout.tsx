import { PortalShell } from "@/components/portal-shell";
import { ToastProvider } from "@/components/toast";

// The provider sits above the shell, so toasts outlive page changes and render on top of everything
export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <ToastProvider>
      <PortalShell>{children}</PortalShell>
    </ToastProvider>
  );
}
