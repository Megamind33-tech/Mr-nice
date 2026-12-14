"use client";

import dynamic from "next/dynamic";

/** The ticket studio loads in the browser only: its canvas engine (Fabric.js) needs `window`. */
export const TicketStudio = dynamic(() => import("./studio"), {
  ssr: false,
  loading: () => (
    <div className="lumio-editor fixed inset-0 z-50 flex items-center justify-center bg-ink-100 text-sm text-ink-500" role="status">
      Opening the ticket studio…
    </div>
  ),
});
