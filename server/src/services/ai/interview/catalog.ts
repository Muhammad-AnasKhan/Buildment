import { prisma } from "../../../db/prisma.js";
import { interviewCatalog } from "../../../shared/api/interviews.js";
import { getInterviewTiming } from "./timing.js";

export async function listInterviewTracks() {
  const rows = await prisma.interviewTrack.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { slug: "asc" }],
    select: {
      id: true, slug: true, name: true, description: true,
      topics: { orderBy: { sortOrder: "asc" }, select: { name: true } },
    },
  });
  const tracks = await Promise.all(rows.map(async ({ topics, ...track }) => ({
    ...track, ...await getInterviewTiming(track.id), topics: topics.map(({ name }) => name),
  })));
  return interviewCatalog.parse({ tracks });
}
