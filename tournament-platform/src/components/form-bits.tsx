"use client";
import { useFormStatus } from "react-dom";
import { cn } from "@/lib/utils";

export function Field({ label, name, type = "text", defaultValue, required, placeholder, hint, autoComplete, className, ...rest }: {
  label: string; name: string; type?: string; defaultValue?: string; required?: boolean; placeholder?: string; hint?: string; autoComplete?: string; className?: string;
} & Record<string, unknown>) {
  const id = `f-${name}`;
  return (
    <div className={cn("grid gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-semibold text-white/80">{label}{required && <span className="text-[#ff2d78]"> *</span>}</label>
      <input id={id} name={name} type={type} defaultValue={defaultValue} required={required} placeholder={placeholder} autoComplete={autoComplete}
        className="h-12 border border-white/20 bg-[#17101c] px-4 text-white placeholder:text-white/35 focus:border-[#00ff85] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00ff85]/40" {...rest} />
      {hint && <p className="text-xs text-white/50">{hint}</p>}
    </div>
  );
}

export function Submit({ children, pendingText = "Working..." }: { children: React.ReactNode; pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="display h-12 w-full bg-[#00ff85] px-6 text-xl text-[#2a0a33] transition hover:bg-white disabled:opacity-60">
      {pending ? pendingText : children}
    </button>
  );
}

export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return <p role="alert" className="border-l-4 border-[#ff2d78] bg-[#ff2d78]/10 px-4 py-3 text-sm text-white">{message}</p>;
}
