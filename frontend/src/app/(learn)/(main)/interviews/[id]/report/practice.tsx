"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import type { PracticeArea } from "@/shared/api/interview-practice";

export function Practice({ id }: { id: string }) {
  const [areas, setAreas] = useState<PracticeArea[] | null>();
  useEffect(() => {
    const controller = new AbortController();
    apiFetch<PracticeArea[]>("/api/v1/interviews/attempts/" + encodeURIComponent(id) + "/practice",
      { signal: controller.signal, cache: "no-store" })
      .then(data => { if (!controller.signal.aborted) setAreas(data); })
      .catch(() => { if (!controller.signal.aborted) setAreas(null); });
    return () => controller.abort();
  }, [id]);

  return <section className="mt-6 space-y-4 rounded-xl border bg-card p-5">
    <h2 className="text-xl font-semibold">What to practise next</h2>
    {areas === undefined && <p role="status">Finding courses…</p>}
    {areas === null && <p role="alert">Course suggestions are unavailable. <a className="underline" href={"/interviews/" + encodeURIComponent(id) + "/report"}>Try again</a></p>}
    {areas?.map(area => <article key={area.topic} className="space-y-2 border-t pt-4">
      <h3 className="font-medium">{area.topic} · {area.score}/100</h3>
      <p>{area.suggestion}</p>
      {area.courses.length === 0 && <p>No matching course is currently available for this topic.</p>}
      {area.courses.map(course => <p key={course.slug}>
        <Link className="inline-block py-1 font-medium text-primary underline" href={"/catalog/" + encodeURIComponent(course.slug)}>{course.title}</Link>
        {" "}covers {course.match}, which can help with {area.topic}.
      </p>)}
    </article>)}
  </section>;
}
