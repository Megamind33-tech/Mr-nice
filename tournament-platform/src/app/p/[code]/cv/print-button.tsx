"use client";
export function PrintButton() {
  return <button type="button" onClick={() => window.print()} className="h-11 bg-[#14160f] px-5 text-sm font-semibold text-white">Print or save as PDF</button>;
}
