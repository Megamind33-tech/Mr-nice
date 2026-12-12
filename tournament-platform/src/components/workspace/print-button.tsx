"use client";
import { btnGhost } from "./ui";

export function PrintButton() {
  return <button type="button" onClick={() => window.print()} className={`${btnGhost} print:hidden`}>Print or save as PDF</button>;
}
