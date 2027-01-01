import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight, Check, BookOpen, Headphones, ListChecks, MessageCircleQuestion } from "lucide-react";
import { ProductTour, WatchDemo } from "./product-tour";
import { Subjects, Projects, Teachers, Reviews } from "./discovery";
import { HomeAi } from "@/components/marketing/edorax/home-ai";
import { getHomeCatalogResult, type HomeCatalogResult } from "@/lib/home-catalog";
import { courseAuthor, coursePrice } from "@/lib/course-facts";
import CourseFinder from "./course-finder";
import { SiteHeader } from "@/components/site/site-header";
import { SiteFooter } from "@/components/site/site-footer";
import { HeroLab } from "@/components/marketing/edorax/hero-lab/hero-lab";
import {
  CatalogNumbers, CatalogSections, CatalogSectionsFallback, Certificates, Faq, Pricing, ResearchReferences,
} from "@/components/marketing/edorax/home-sections";
import { getShellLabTotals } from "@/lib/shell-labs-server";
import { getSessionUser } from "@/server/auth/guards";
import { homeRouteForRole } from "@/server/auth/access-rules";
import LessonPreview from "./lesson-preview";
import s from "./page.module.css";

export const metadata = {
  title: "Interactive courses for work and everyday life",
  description: "Explore communication, career skills, technology and more. Try interactive lessons without signing up and learn at your own pace.",
  robots: { index: false },
};

const goals = [
  ["communication", "Explain my ideas clearly", "Practice turning a rough idea into a message your audience can follow."],
  ["dw-level-0", "Build my first website", "Start with a blank page and build a website you can share. No coding experience required."],
  ["career-brand", "Prepare for a job search", "Learn how to describe your strengths and show employers what you’ve worked on."],
  ["build-with-ai", "Use AI in a project", "Practice giving AI clear instructions and checking the work it produces."],
  ["aws-in-practice", "Learn cloud computing", "Design a system on AWS and see how your choices affect security and cost."],
];

function Recommendations({ courses }: Pick<HomeCatalogResult, "courses">) {
  const options = goals.flatMap(([slug, goal, outcome]) => {
    const course = courses.find(item => item.slug === slug);
    if (!course) return [];
    const { title, estimatedHours, difficulty, chapterCount, coverUrl } = course;
    return [{ slug, goal, outcome, title, estimatedHours, difficulty, chapterCount, coverUrl,
      author: courseAuthor(course), price: coursePrice(course) }];
  });
  return options.length ? <CourseFinder options={options} /> : <Link href="/catalog">View available courses</Link>;
}

export default async function Landing2Page() {
  const [user, shellLabs, catalog] = await Promise.all([getSessionUser(), getShellLabTotals(), getHomeCatalogResult()]);
  const { courses } = catalog;
  const account = user ? { href: homeRouteForRole(user.role), label: "Dashboard" } : null;

  return (
    <div className={s.page}>
      <SiteHeader tone="light" account={account} />
      <main id="main-content" tabIndex={-1}>
        <section className={s.hero} id="top">
          <div className={s.copy}>
            <div className={s.label}><BookOpen size={19} aria-hidden /> Interactive courses</div>
            <h1><span>Learn skills.</span> Practice them.<br /> <span>Prove them.</span></h1>
            <p>Write a clearer email, build a website or prepare for an interview. Practice at your own pace and earn a certificate you can share.</p>
            <div className={s.actions}>
              <Link href="/catalog">Browse courses <ArrowRight size={19} aria-hidden /></Link>
              <WatchDemo />
            </div>
            <ul className={s.perks}>
              {["Free starter courses", "Try without signing in", "No subscription"].map(text => (
                <li key={text}><Check size={15} aria-hidden />{text}</li>
              ))}
            </ul>
          </div>
          <LessonPreview />
        </section>
        <CatalogNumbers catalog={courses} shellLabs={shellLabs} />
        <ProductTour />
        <Subjects courses={courses} />
        <section className={s.finder} id="finder">
          <div className={s.label}>Course finder</div>
          <h2>What’s your goal?</h2>
          <Recommendations courses={courses} />
        </section>
        <Suspense fallback={<CatalogSectionsFallback />}>
          <CatalogSections shellLabs={shellLabs} featuredCatalog={catalog} />
        </Suspense>
        <section className={s.practice} id="method">
          <h2>How a lesson works</h2>
          <ol className={s.steps}>
            {[
              { Icon: MessageCircleQuestion, title: "Start with a question", text: "Try an answer before you read. You’ll know what to look for in the lesson." },
              { Icon: Headphones, title: "Read or listen", text: "Follow the explanation at your own pace. Replay the parts you want to hear again." },
              { Icon: ListChecks, title: "Check your work", text: "Put the idea to use in a quiz or lab. Use the feedback to try again." },
            ].map(({ Icon, title, text }) => (
              <li key={title}><Icon aria-hidden size={30} /><h3>{title}</h3><p>{text}</p></li>
            ))}
          </ol>
          <p>Try these demos and <Link href="/labs/visual">visual labs</Link> without signing in.
            {" "}Full <Link href="/labs/shell">terminal labs</Link> require a free account.</p>
          <HeroLab />
          <p className={s.beginner}>
            New to coding? Start with <Link href="/catalog/dw-level-0">Your First Website</Link> for free.
            {" "}Paid courses cost $10 each, with no subscription.
          </p>
        </section>
        <Projects courses={courses} />
        <HomeAi />
        <Teachers courses={courses} />
        <Certificates />
        <Suspense fallback={null}><Reviews courses={courses} /></Suspense>
        <Pricing shellLabs={shellLabs} />
        <details className={s.sources}>
          <summary>Learning research and technical references</summary>
          <ResearchReferences />
        </details>
        <Faq />
        <div className={s.catalogCall}>
          <h2>What would you like to learn?</h2>
          <Link href="/catalog?price=free">Explore free courses <ArrowRight size={19} aria-hidden /></Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
