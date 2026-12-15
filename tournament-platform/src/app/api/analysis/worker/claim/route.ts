import { SPEEDS, normaliseSpeed } from "@/lib/analysis-speed";
import { claimJob, workerAuthorised } from "@/lib/analysis-data";

/** A worker asks for the next job. 204 when there is nothing to do. */
export async function POST(request: Request) {
  if (!workerAuthorised(request)) return new Response("Unauthorised", { status: 401 });
  const next = await claimJob();
  if (!next) return new Response(null, { status: 204 });
  const { job, stage } = next;
  return Response.json({
    id: job.id, stage,
    speed: normaliseSpeed(job.speed), stride: SPEEDS[normaliseSpeed(job.speed)].stride,
    videoUrl: `/api/analysis/worker/${job.id}/video`,
    trackingUrl: `/api/analysis/worker/${job.id}/tracking`,
    calibration: stage === "project" ? job.calibration : undefined,
  });
}
