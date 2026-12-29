import type * as React from "react";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { useIsDesktop } from "@/hooks/use-media-query";
import { cn } from "@/lib/utils";

type ResponsiveDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
  /**
   * Phones get a full screen from the top instead of a bottom sheet. For search screens: a sheet
   * keeps its input and results low, where the on-screen keyboard covers them
   */
  fullScreenOnPhone?: boolean;
  /** Full screen only: leave focus on the dialog, so no input opens the keyboard by itself */
  keepKeyboardClosed?: boolean;
};

/** A bottom sheet on phones (thumb-reachable) and a centred dialog on larger screens. */
function ResponsiveDialog({ open, onOpenChange, title, description, children, className, fullScreenOnPhone = false, keepKeyboardClosed = false }: ResponsiveDialogProps) {
  const isDesktop = useIsDesktop();

  if (!isDesktop && fullScreenOnPhone) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          className={cn(
            "top-0 left-0 h-dvh max-h-none w-full max-w-none translate-x-0 translate-y-0 gap-3 overflow-hidden rounded-none border-0 px-4 pt-[calc(env(safe-area-inset-top)+1rem)] pb-[calc(env(safe-area-inset-bottom)+0.75rem)] shadow-none",
            className,
          )}
          closeClassName="top-[calc(env(safe-area-inset-top)+0.75rem)]"
          onOpenAutoFocus={keepKeyboardClosed ? (event) => {
            event.preventDefault();
            (event.currentTarget as HTMLElement).focus();
          } : undefined}
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description ? <DialogDescription>{description}</DialogDescription> : null}
          </DialogHeader>
          {children}
        </DialogContent>
      </Dialog>
    );
  }

  if (isDesktop) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className={cn("max-w-xl", className)}>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description ? <DialogDescription>{description}</DialogDescription> : null}
          </DialogHeader>
          {children}
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange} repositionInputs={false}>
      <DrawerContent className={className}>
        <DrawerHeader>
          <DrawerTitle>{title}</DrawerTitle>
          {description ? <DrawerDescription>{description}</DrawerDescription> : null}
        </DrawerHeader>
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]">
          {children}
        </div>
      </DrawerContent>
    </Drawer>
  );
}

export { ResponsiveDialog };
