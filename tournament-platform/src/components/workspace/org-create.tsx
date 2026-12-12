"use client";
import type { FormState } from "@/app/actions/auth";
import { WsField, WsForm, WsSelect } from "./forms";

type Act = (p: FormState, fd: FormData) => Promise<FormState>;

export function SeasonCreate({ action, year }: { action: Act; year: number }) {
  return (
    <WsForm action={action} submit="Add season" saved="Season added.">
      <WsField label="Name" name="name" required placeholder={`${year}/${String(year + 1).slice(2)}`} />
      <div className="grid gap-3 sm:grid-cols-2"><WsField label="Starts" name="startsOn" type="date" required /><WsField label="Ends" name="endsOn" type="date" required /></div>
      <WsField label="Age cutoff date" name="ageCutoffOn" type="date" required defaultValue={`${year}-01-01`} hint="Age groups such as U17 are measured on this date." />
    </WsForm>
  );
}

export function CompetitionCreate({ action, sports, sport, formats, genders, ages }: { action: Act; sports: [string, string][]; sport?: string; formats: [string, string][]; genders: [string, string][]; ages: [string, string][] }) {
  return (
    <WsForm action={action} submit="Add competition" saved="Competition added. Add it to a season next.">
      <WsField label="Name" name="name" required placeholder="Super League" />
      <div className="grid gap-3 sm:grid-cols-2">
        <WsSelect label="Sport" name="sportId" required defaultValue={sport} options={sports} />
        <WsSelect label="Format" name="format" required defaultValue="league" options={formats} />
        <WsSelect label="Who plays" name="gender" required defaultValue="men" options={genders} />
        <WsSelect label="Age group" name="ageGroup" required defaultValue="open" options={ages} />
      </div>
      <WsField label="Division" name="tier" type="number" min={1} max={20} hint="1 for the top division. Leave empty for a cup." />
    </WsForm>
  );
}
