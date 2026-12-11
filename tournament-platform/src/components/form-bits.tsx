"use client";
import { useFormStatus } from "react-dom";
import { cn } from "@/lib/utils";

export function Field({ label, name, type = "text", defaultValue, required, placeholder, hint, autoComplete, className, ...rest }: {
  label: string; name: string; type?: string; defaultValue?: string; required?: boolean; placeholder?: string; hint?: string; autoComplete?: string; className?: string;
} & Record<string, unknown>) {
  const id = `f-${name}`;
  return (
    <div className={cn("grid gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-semibold text-black/80">{label}{required && <span className="text-red-600"> *</span>}</label>
      <input id={id} name={name} type={type} defaultValue={defaultValue} required={required} placeholder={placeholder} autoComplete={autoComplete}
        className="h-12 w-full min-w-0 border border-black/20 bg-[#f4f5ef] px-4 text-black placeholder:text-black/35 focus:border-black focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c9f53b]" {...rest} />
      {hint && <p className="text-xs text-black/50">{hint}</p>}
    </div>
  );
}

export function Submit({ children, pendingText = "Working..." }: { children: React.ReactNode; pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="mk-h h-12 w-full bg-[#c9f53b] px-6 text-xl text-black transition hover:bg-black hover:text-white disabled:opacity-60">
      {pending ? pendingText : children}
    </button>
  );
}

export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return <p role="alert" className="border-l-4 border-black bg-black/5 px-4 py-3 text-sm text-black">{message}</p>;
}
