import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { SITE_SHARE_IMAGE } from "@/lib/site";
import { LAB_KINDS, labKindFromParam, type LabKindId } from "@/lib/learn-areas";
import { shellCollections, visualCollections, type LabCollection } from "@/lib/lab-collections";
import { labTopicStyle } from "@/lib/lab-topics";
import { visualLabGroups } from "@/lib/visual-labs";
import { loadVisualLabProgress } from "@/lib/visual-labs-server";
import { loadGuidedTracks } from "@/lib/guided-labs-server";
import { loadShellLabProgress, loadShellLabs } from "@/lib/shell-labs-server";
import { shellLevelLabel, shellTopicLabel, type PublicShellLab } from "@/lib/shell-labs";
import { getSessionUser } from "@/server/auth/guards";
import { AreaPage } from "@/components/areas/area-page";
import { CollectionTile, FeaturedLab, LabCard, LabGrid, LabTag } from "@/components/areas/lab-card";
import { LinkTabs } from "@/components/areas/link-tabs";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Labs",
  description: "Build it, break it, and see the result. Collections of hands-on labs: Linux, Docker, Kubernetes, Ansible, System Design and Networking.",
  alternates: { canonical: "/labs" },
  openGraph: { title: "Labs on Edorax", url: "/labs", images: [SITE_SHARE_IMAGE] },
};

// The Labs overview: one tab per kind of lab (?kind=shell, visual or guided), so a learner sees
// one short list at a time. Labs live in collections, one page per topic (/labs/linux,
// /labs/networking and so on, see labs/[topic]/page.tsx). The terminal tab opens first and
// starts with one lab to continue or to begin with.

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function stepsDone(lab: PublicShellLab, done: string[] | undefined) {
  return lab.steps.filter((step) => done?.includes(step.id)).length;
}

function Intro({ children }: { children: ReactNode }) {
  return <p className="my-5 max-w-3xl text-base text-muted-foreground">{children}</p>;
}

function Collections({ items, finished }: { items: LabCollection[]; finished?: Record<string, number> }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => (
        <CollectionTile key={item.id} topic={labTopicStyle(item.id)} name={item.name} intro={item.intro} count={item.count} done={finished?.[item.id]} href={item.href} />
      ))}
    </ul>
  );
}

export default async function LabsPage({ searchParams }: { searchParams: SearchParams }) {
  const query = await searchParams;
  const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
  const kind = labKindFromParam(one(query.kind));
  // Old addresses from before the collections: /labs?kind=shell&topic=linux and the like.
  const oldTopic = one(query.topic);
  if (oldTopic && /^[a-z0-9-]+$/.test(oldTopic)) redirect(`/labs/${oldTopic}`);

  const [guided, shellLabs, shellProgress, visualProgress, user] = await Promise.all([
    loadGuidedTracks(),
    loadShellLabs(),
    kind === "shell" ? loadShellLabProgress() : ({} as Awaited<ReturnType<typeof loadShellLabProgress>>),
    kind === "visual" ? loadVisualLabProgress() : ({} as Awaited<ReturnType<typeof loadVisualLabProgress>>),
    getSessionUser(),
  ]);
  const shell = shellCollections(shellLabs);
  const visualGroups = visualLabGroups();
  const visual = visualCollections(visualGroups);
  const shellInBrowser = shellLabs.filter((lab) => lab.browser).length;
  const finished = Object.fromEntries(
    shell.map((item) => [item.id, shellLabs.filter((lab) => lab.topic === item.id && lab.steps.length > 0 && stepsDone(lab, shellProgress[lab.slug]) >= lab.steps.length).length]),
  );
  const visualFinished = Object.fromEntries(
    visualGroups.map((group) => [group.id, group.labs.filter((lab) => visualProgress[lab.slug]?.passed).length]),
  );

  // The featured lab: one the learner has started, else the first lab not done yet (browser labs first).
  const inProgress = shellLabs.find((lab) => {
    const done = stepsDone(lab, shellProgress[lab.slug]);
    return done > 0 && done < lab.steps.length;
  });
  const nextUp = [...shellLabs.filter((lab) => lab.browser), ...shellLabs.filter((lab) => !lab.browser)].find((lab) => stepsDone(lab, shellProgress[lab.slug]) === 0);
  const featured = inProgress ?? nextUp;
  const account = user ? "" : " You need a free account.";
  const hasProgress = Object.keys(shellProgress).length > 0;

  const counts: Record<LabKindId, number> = { shell: shellLabs.length, visual: visual.reduce((sum, item) => sum + item.count, 0), guided: guided.length };
  const tabs = (["shell", "visual", "guided"] as const).map((id) => ({
    href: id === "shell" ? "/labs" : `/labs?kind=${id}`,
    // "Terminal", "Visual", "Guided": the heading above says Labs, and all three fit on a phone.
    label: LAB_KINDS.find((item) => item.id === id)?.name.replace(/ labs$/, "") ?? id,
    count: counts[id] || undefined,
    active: kind === id,
  }));

  return (
    <AreaPage>
      <h1 className="text-[32px] leading-tight tracking-[-0.035em] sm:text-[40px]">Labs</h1>
      <LinkTabs label="Kinds of labs" tabs={tabs} className="mt-4" />

      {kind === "shell" ? (
        <section aria-label="Terminal labs">
          <Intro>
            Type real commands on a real machine, and every step is checked. {shellInBrowser > 0 ? `${shellInBrowser} labs start in your browser.` : ""}
            {account}
          </Intro>
          {featured ? (
            <div className="mb-5">
              <FeaturedLab
                eyebrow={inProgress ? "Continue where you stopped" : hasProgress ? "Your next lab" : "Start here"}
                title={featured.title}
                href={`/labs/shell/${featured.slug}`}
                cta={inProgress ? "Continue the lab" : featured.browser ? "Start in your browser" : "Open the lab"}
                facts={[shellTopicLabel(featured.topic), shellLevelLabel(featured.level), ...(featured.minutes > 0 ? [`${featured.minutes} min`] : [])]}
                progress={{ done: stepsDone(featured, shellProgress[featured.slug]), total: featured.steps.length }}
              />
            </div>
          ) : null}
          {shell.length > 0 ? (
            <Collections items={shell} finished={finished} />
          ) : (
            <p className="rounded-xl border border-dashed border-border bg-card p-5 text-base text-muted-foreground">The terminal labs could not be loaded right now. Try again in a minute.</p>
          )}
        </section>
      ) : kind === "visual" ? (
        <section aria-label="Visual labs">
          <Intro>Design a system on a board, choose what to break, and press Run. No code, and no account needed.</Intro>
          <Collections items={visual} finished={visualFinished} />
        </section>
      ) : (
        <section aria-label="Guided labs">
          <Intro>
            A real project built step by step, with tests, quizzes and a final project that is checked for you.{" "}
            <Link href="/labs/guided" className="font-bold text-primary underline-offset-4 hover:underline">
              How guided labs work
            </Link>
          </Intro>
          <LabGrid>
            {guided.map(({ track, open, title, length, price, href }) => (
              <LabCard
                key={track.slug}
                title={open ? title : `${track.level}: ${track.fallbackTitle}`}
                body={track.audience}
                href={open && href ? href : undefined}
                tag={open ? <LabTag tone="good">Open</LabTag> : <LabTag>Coming soon</LabTag>}
                facts={[length, price].filter((fact): fact is string => Boolean(fact))}
              />
            ))}
          </LabGrid>
        </section>
      )}
    </AreaPage>
  );
}
