import { z } from "zod";
import { openProject } from "@/billing/project-route";
import { json, readRequest } from "@/budget/request";

export const dynamic = "force-dynamic";

const schema = z.strictObject({ designId: z.uuid(), room: z.string().trim().min(1).max(60) });

/** Uses one of the project's designs to unlock a free preview of the user's. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const opened = await openProject(request, (await params).id, { change: true });
  if ("response" in opened) return opened.response;
  const read = await readRequest(request, schema);
  if ("response" in read) return read.response;
  const { source, session, project } = opened;
  const result = await source.attachDesign(project.id, session.userId, read.data.designId, read.data.room);
  return json({ result }, result === "ok" ? 200 : 409);
}
