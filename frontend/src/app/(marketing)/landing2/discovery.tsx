import Image from "next/image";
import Link from "next/link";
import {
  ArrowUpRight, BrainCircuit, BriefcaseBusiness, Cloud, Globe, MessagesSquare,
  Monitor, Network, Sprout, Star, Workflow,
} from "lucide-react";
import type { CatalogCourseSummary } from "@/shared/api/catalog";
import type { CourseReviewsView } from "@/components/learn/course-reviews";
import { serverApiFetch } from "@/lib/api-server";
import { courseAuthor } from "@/lib/course-facts";
import { matchesKeywords, skillsForCourse } from "@/lib/home-course-skills";
import { TopicGrid } from "./topic-grid";
import s from "./discovery.module.css";

type Props = { courses: CatalogCourseSummary[] };

const subjects = [
  { label: "Communication", Icon: MessagesSquare, words: ["communication", "collaboration", "articulating"] },
  { label: "AI Engineering", Icon: BrainCircuit },
  { label: "Web Development", Icon: Monitor },
  { label: "Career & business", Icon: BriefcaseBusiness, words: ["career", "founder", "business", "paid work", "interview", "ownership"] },
  { label: "Personal development", Icon: Sprout, words: ["habits", "resilience", "decision making", "adaptability", "faith", "cause and effect"] },
  { label: "Cloud & DevOps", Icon: Cloud },
  { label: "System Design", Icon: Workflow },
  { label: "Networking", Icon: Network },
  { label: "Design", Icon: Globe, words: ["product design", "graphic design", "ux design", "ui design"] },
];

export function Subjects({ courses }: Props) {
  if (!courses.length) return null;
  const groups = subjects.map(({ label, Icon, words }) => ({
    label, Icon,
    items: courses.filter(course => words
      ? matchesKeywords([course.title, course.subcategory ?? "", ...course.tags], words)
      : skillsForCourse(course).includes(label)),
  })).filter(group => group.items.length);
  if (!groups.length) return null;
  return (
    <section className={s.wrap} id="subjects">
      <div className={s.label}>Subjects</div>
      <h2>Explore by topic</h2>
      <TopicGrid groups={groups.map(({ label, items, Icon }) => ({
        label, icon: <Icon size={32} aria-hidden />,
        courses: items.map(({ slug, title }) => ({ slug, title })),
      }))} />
    </section>
  );
}

const projects = [
  { slug: "site-and-outreach", file: "a2-home-s-laptop.png", title: "A personal portfolio", text: "Introduce yourself and put your best work on one page." },
  { slug: "multi-vendor-marketplace", file: "marketplace-overview.png", title: "An online marketplace", text: "Build a storefront where shoppers can explore products from multiple sellers." },
  { slug: "multi-vendor-marketplace", file: "vendor-dashboard.png", title: "A seller dashboard", text: "Give each seller a workspace to manage their store and orders." },
];

export function Projects({ courses }: Props) {
  const live = projects.filter(project => courses.some(c => c.slug === project.slug));
  if (!live.length) return null;
  return (
    <section className={s.wrap} id="projects">
      <div className={s.label}>Course projects</div>
      <h2>What you’ll build</h2>
      <div className={s.cards}>
        {live.map(({ slug, file, title, text }) => {
          const src = `/showcase/${slug}/${file}`;
          return (
            <article className={s.project} key={file}>
              <a href={src} target="_blank" rel="noopener noreferrer" aria-label={`Open full screenshot of ${title.toLowerCase()} in a new tab`}>
                <Image unoptimized fill src={src} alt={title} />
                <ArrowUpRight size={28} aria-hidden />
              </a>
              <div>
                <h3>{title}</h3>
                <p>{text}</p>
                <Link href={`/catalog/${slug}`}>Explore course <ArrowUpRight size={17} aria-hidden /></Link>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function Teachers({ courses }: Props) {
  const authors = new Map<string, CatalogCourseSummary[]>();
  for (const course of courses) {
    const name = courseAuthor(course);
    if (name) authors.set(name, [...(authors.get(name) ?? []), course]);
  }
  if (!authors.size) return null;
  return (
    <section className={s.wrap} id="instructors">
      <div className={s.label}>Instructors and course authors</div>
      <h2>Who you’ll learn from</h2>
      <div className={s.cards}>
        {[...authors].sort((a,b) => b[1].length - a[1].length).slice(0, 3).map(([name, list]) => (
          <article key={name} className={s.person}>
            <span aria-hidden>{name.split(" ").map(word => word[0]).slice(0, 2).join("")}</span>
            <h3>{name}</h3>
            <p>{list.length} published {list.length === 1 ? "course" : "courses"}</p>
            {list.slice(0, 2).map(course => (
              <Link key={course.slug} href={`/catalog/${course.slug}`}>{course.title}<ArrowUpRight size={17} aria-hidden /></Link>
            ))}
          </article>
        ))}
      </div>
    </section>
  );
}

export async function Reviews({ courses }: Props) {
  const popular = courses.filter(c => c.ratingCount > 0).sort((a,b) => b.ratingCount - a.ratingCount).slice(0, 3);
  const reviews = await Promise.all(popular.map(async course => {
    try {
      const result = await serverApiFetch<CourseReviewsView>(
        `/api/v1/catalog/${encodeURIComponent(course.slug)}/reviews?page=1&pageSize=1`,
        { token: null, revalidate: 300, signal: AbortSignal.timeout(4000) },
      );
      const item = result.items[0];
      return item?.review.trim() ? { course, item } : null;
    } catch {
      return null;
    }
  }));
  if (!reviews.some(Boolean)) return null;
  return (
    <section className={s.wrap} id="reviews">
      <div className={s.label}>Learner reviews</div>
      <h2>In their own words</h2>
      <div className={s.cards}>
        {reviews.map(review => {
          if (!review) return null;
          const { course, item } = review;
          const split = item.review.length > 280 ? item.review.indexOf(" ", 220) : -1;
          return (
            <figure key={item.id} className={s.review}>
              <div role="img" aria-label={`${item.rating} out of 5 stars`}>
                {[1,2,3,4,5].map(n => <Star key={n} size={19} aria-hidden fill={n <= item.rating ? "#ffc933" : "none"} />)}
              </div>
              <blockquote>
                {split < 0 ? item.review : (
                  <>
                    {item.review.slice(0, split)}
                    <details><summary>Continue reading</summary>{item.review.slice(split)}</details>
                  </>
                )}
              </blockquote>
              <figcaption>{item.reviewer}
                <Link href={`/catalog/${course.slug}#course-reviews-heading`}>{course.title}</Link>
              </figcaption>
            </figure>
          );
        })}
      </div>
    </section>
  );
}
