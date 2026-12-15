import type { Metadata } from "next";
import Image from "next/image";
import { LegalPage, Sec } from "@/components/legal/legal-page";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Credits | ${BRAND.name}`, description: `The photographers, typefaces and open-source software behind ${BRAND.name}.` };

/**
 * Every stock photo used on the site, with its source and licence. Keep this in step with public/img:
 * add a line here whenever a photo is added there.
 */
const UNSPLASH = [
  { src: "/img/scene/match-eswatini.jpg", what: "Football match", by: "proudlyswazi", id: "ANTn7SL3XNA" },
  { src: "/img/scene/goal.jpg", what: "Football on a dusty pitch", by: "Alfonso Scarpa", id: "6QtDgNC3J74" },
  { src: "/img/scene/celebrate.jpg", what: "Players celebrating", by: "Alfonso Scarpa", id: "SC8ep12wbcI" },
  { src: "/img/scene/stands.jpg", what: "Fans in the stands", by: "Huang Lin", id: "eFM8hvTWfE8" },
  { src: "/img/scene/fan-shirt.jpg", what: "Fan with a scarf in a stadium", by: "Emerson Vieira", id: "V6kZMhjWveo" },
  { src: "/img/scene/players.jpg", what: "Players on the field", by: "Jakob Rosen", id: "pxEutquCoI0" },
  { src: "/img/sports/netball.jpg", what: "Netball", by: "Tlou Manamela", id: "iLoORezD6Ig" },
  { src: "/img/sports/basketball.jpg", what: "Basketball", by: "JC Gellidon", id: "XmYSlYrupL8" },
  { src: "/img/sports/rugby.jpg", what: "Rugby scrum", by: "Olga Guryanova", id: "ft7vJxwl2RY" },
  { src: "/img/sports/volleyball.jpg", what: "Volleyball", by: "Vince Fleming", id: "aZVpxRydiJk" },
  { src: "/graphics/fx/embers.jpg", what: "Embers in the night (graphics studio sparks)", by: "Peter Yost", id: "ah9tydIdlKA" },
  { src: "/graphics/fx/smoke.jpg", what: "Wispy smoke on black (graphics studio smoke)", by: "Kristin O Karlsen", id: "uZvgUfNmW8I" },
];
const PEXELS = [
  { src: "/img/crowd-10463656.jpg", what: "Crowd in a stadium", id: "10463656" },
  { src: "/img/team.jpg", what: "Team photo" }, { src: "/img/girl-ball.jpg", what: "Young player with a ball" },
  { src: "/img/womens-match.jpg", what: "Women's match" }, { src: "/img/dust-pitch.jpg", what: "Match on a dusty pitch" },
  { src: "/img/hero-striker.jpg", what: "Striker taking a shot" }, { src: "/img/player-ghana.jpg", what: "Player in a national shirt" },
  { src: "/img/training.jpg", what: "Team training" },
];

export default function Credits() {
  return (
    <LegalPage title="Credits" intro={<p>{BRAND.name} is built with the work of photographers, type designers and open-source communities. Thank you. Photos of real clubs and players on {BRAND.name} are uploaded by those clubs and players; the photos below are stock photography used on our own pages.</p>}>
      <Sec id="unsplash" n={1} t="Photography from Unsplash">
        <p>Used under the <a href="https://unsplash.com/license" className="underline" target="_blank" rel="noopener noreferrer">Unsplash License</a>.</p>
        <ul className="!ml-0 grid gap-3 sm:grid-cols-2">{UNSPLASH.map((p) => (
          <li key={p.id} className="!ml-0 flex !list-none items-center gap-3 rounded-xl border border-black/10 p-2">
            <span className="relative size-16 shrink-0 overflow-hidden rounded-lg"><Image src={p.src} alt="" fill sizes="64px" className="object-cover" /></span>
            <span className="text-sm"><span className="block font-semibold text-black">{p.what}</span>Photo by <a href={`https://unsplash.com/photos/${p.id}`} className="underline" target="_blank" rel="noopener noreferrer">{p.by}</a> on Unsplash</span>
          </li>))}</ul>
      </Sec>
      <Sec id="pexels" n={2} t="Photography from Pexels">
        <p>Used under the <a href="https://www.pexels.com/license/" className="underline" target="_blank" rel="noopener noreferrer">Pexels License</a>.</p>
        <ul className="!ml-0 grid gap-3 sm:grid-cols-2">{PEXELS.map((p) => (
          <li key={p.src} className="!ml-0 flex !list-none items-center gap-3 rounded-xl border border-black/10 p-2">
            <span className="relative size-16 shrink-0 overflow-hidden rounded-lg"><Image src={p.src} alt="" fill sizes="64px" className="object-cover" /></span>
            <span className="text-sm"><span className="block font-semibold text-black">{p.what}</span>{p.id ? <>Photo <a href={`https://www.pexels.com/photo/${p.id}/`} className="underline" target="_blank" rel="noopener noreferrer">on Pexels</a></> : "Photo on Pexels"}</span>
          </li>))}</ul>
      </Sec>
      <Sec id="type" n={3} t="Typefaces">
        <p>Inter, Geist, Playfair Display, Archivo, Barlow Condensed and Unbounded, all used under the SIL Open Font License and served through Google Fonts.</p>
      </Sec>
      <Sec id="software" n={4} t="Open-source software">
        <p>{BRAND.name} runs on open-source software, including Next.js, React, PostgreSQL, Drizzle ORM, Tailwind CSS, Lucide icons and Zod, each used under its own open-source licence.</p>
        <p className="mt-3">The ticket studio is built on <a href="https://github.com/vipinyadav01/lumio-design-studio" className="underline" target="_blank" rel="noopener noreferrer">Lumio Design Studio</a>, copyright 2026 Vipin Yadav, used and adapted under the MIT License, and draws with <a href="https://fabricjs.com" className="underline" target="_blank" rel="noopener noreferrer">Fabric.js</a> (MIT). Ticket typefaces (Inter, Poppins, Montserrat, Space Grotesk, Saira Condensed, Oswald, Teko, Bebas Neue, Anton, Archivo Black, Russo One, Black Ops One, Playfair Display, Roboto Slab, Lobster and Dancing Script) come from Fontsource under the SIL Open Font License.</p>
        <p className="mt-3">The graphics studio removes photo backgrounds with <a href="https://github.com/ZhengPeng7/BiRefNet" className="underline" target="_blank" rel="noopener noreferrer">BiRefNet</a> (MIT License, Zheng Peng and contributors, in the ONNX build by the Transformers.js community), with <a href="https://github.com/ZHKKKe/MODNet" className="underline" target="_blank" rel="noopener noreferrer">MODNet</a> (Apache 2.0) as a backup, run with <a href="https://github.com/huggingface/transformers.js" className="underline" target="_blank" rel="noopener noreferrer">Transformers.js</a> (Apache 2.0). Graphics are drawn with node-canvas and sharp.</p>
        <p className="mt-3">The Jersey Studio draws in 3D with <a href="https://threejs.org" className="underline" target="_blank" rel="noopener noreferrer">three.js</a> (MIT License, three.js authors), on a mannequin from the <a href="https://github.com/makehumancommunity/makehuman" className="underline" target="_blank" rel="noopener noreferrer">MakeHuman</a> project (CC0). Its name and number lettering uses Oswald, Bebas Neue, Anton, Teko, Saira Condensed, Barlow Condensed, Russo One, Black Ops One, Graduate, Staatliches, Archivo Black, Bungee, Racing Sans One, Orbitron and Alfa Slab One, each under the SIL Open Font License (licence texts in <code>public/jersey-studio/fonts/licenses</code>). The studio descends from the FashionCraft viewer by opopina (MIT License). The animal and camouflage photo prints were made for {BRAND.name} on Magnific.</p>
      </Sec>
      <Sec id="brand" n={5} t="The GSN name and logo">
        <p>The {BRAND.fullName} name and logo belong to {BRAND.name} and may not be used without permission. Club names, crests and kits belong to their clubs.</p>
      </Sec>
    </LegalPage>
  );
}
