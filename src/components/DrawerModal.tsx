"use client";

import { Drawer } from "vaul";
import type { ReactNode } from "react";

interface DrawerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
}

export function DrawerModal({
  open,
  onOpenChange,
  title,
  description,
  children,
}: DrawerModalProps) {
  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs" />
        <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[90vh] max-w-lg flex-col rounded-t-3xl border border-zinc-800 bg-zinc-950 text-zinc-100 outline-none">
          <div className="mx-auto mt-3 h-1.5 w-12 shrink-0 rounded-full bg-zinc-700" />
          <div className="overflow-y-auto px-5 pt-4 pb-8">
            <Drawer.Title className="text-lg font-semibold tracking-tight text-zinc-50">
              {title}
            </Drawer.Title>
            {description && (
              <Drawer.Description className="mt-1 text-sm text-zinc-400">
                {description}
              </Drawer.Description>
            )}
            <div className="mt-4">{children}</div>
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
