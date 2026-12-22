import { FileText } from "lucide-react";

export function BrandLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0b2545] text-white shadow-sm">
        <FileText className="h-5 w-5" strokeWidth={2.2} />
      </div>
      {!compact && (
        <div className="leading-tight">
          <div className="text-[15px] font-bold tracking-tight text-[#0b2545]">
            AjaiaDocs
          </div>
          <div className="text-[11px] font-medium text-slate-500">
            Team Workspace
          </div>
        </div>
      )}
    </div>
  );
}
