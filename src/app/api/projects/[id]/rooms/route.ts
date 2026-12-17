import { z } from "zod";
import { openProject } from "@/billing/project-route";
import { json, readRequest } from "@/budget/request";

export const dynamic = "force-dynamic";

const schema = z.strictObject({ room: z.string().trim().min(1).max(60), designId: z.uuid() });

/** Makes one of the room's designs the room's chosen design. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const opened = await openProject(request, (await params).id, { change: true });
  if ("response" in opened) return opened.response;
  const read = await readRequest(request, schema);
  if ("response" in read) return read.response;
  const { source, session, project } = opened;
  const chosen = await source.chooseDesign(session.userId, project.id, read.data.room, read.data.designId);
  return chosen ? json({ chosen: true }) : json({ error: "not-found" }, 404);
}
