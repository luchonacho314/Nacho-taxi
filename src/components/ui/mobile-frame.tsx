import { cn } from "@/lib/utils";
import React from "react";

export function MobileFrame({ children, className }: { children: React.ReactNode, className?: string }) {
  return (
    <div className="relative mx-auto border-zinc-800 dark:border-zinc-800 bg-zinc-800 border-[14px] rounded-[2.5rem] h-[680px] w-[340px] shadow-2xl">
      <div className="w-[148px] h-[18px] bg-zinc-800 top-0 rounded-b-[1rem] left-1/2 -translate-x-1/2 absolute"></div>
      <div className="h-[46px] w-[3px] bg-zinc-800 absolute -left-[17px] top-[124px] rounded-l-lg"></div>
      <div className="h-[46px] w-[3px] bg-zinc-800 absolute -left-[17px] top-[178px] rounded-l-lg"></div>
      <div className="h-[64px] w-[3px] bg-zinc-800 absolute -right-[17px] top-[142px] rounded-r-lg"></div>
      <div className={cn("rounded-[2rem] overflow-hidden w-full h-full bg-background", className)}>
        {children}
      </div>
    </div>
  );
}
