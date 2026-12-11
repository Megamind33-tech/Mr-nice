import { Electric } from "./electric";
import { Heritage } from "./heritage";
import { Matchday } from "./matchday";
import { Noir } from "./noir";
import { TEMPLATES as META, type TemplateId } from "./meta";

export { TEMPLATE_IDS, isTemplate, type TemplateId } from "./meta";
const COMPONENTS = { noir: Noir, heritage: Heritage, matchday: Matchday, electric: Electric };
export const TEMPLATES = Object.fromEntries(
  (Object.keys(META) as TemplateId[]).map((id) => [id, { ...META[id], Component: COMPONENTS[id] }]),
) as { [K in TemplateId]: (typeof META)[K] & { Component: (typeof COMPONENTS)[K] } };
