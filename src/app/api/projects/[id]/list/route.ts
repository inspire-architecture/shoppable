import { chosenDesigns } from "@/billing/chosen";
import { homeListCsv } from "@/billing/breakdown";
import { openProject } from "@/billing/project-route";
import { json } from "@/budget/request";

export const dynamic = "force-dynamic";

/** The home's shopping list as a CSV file: Complete Home only, while the project is active. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const opened = await openProject(request, (await params).id, { change: false });
  if ("response" in opened) return opened.response;
  const { session, project } = opened;
  if (!project.homeList || project.status !== "active") {
    return json({ error: "not-found" }, 404);
  }
  const locale = new URL(request.url).searchParams.get("locale") === "de" ? "de" : "en";
  const csv = homeListCsv(await chosenDesigns(session.userId, project), locale);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="home-list-${project.id}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
