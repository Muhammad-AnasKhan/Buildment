"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronRight } from "lucide-react";
import { CatalogCover } from "@/components/marketing/edorax/catalog-cover";
import s from "./page.module.css";

type Recommendation = {
  slug: string;
  goal: string;
  outcome: string;
  title: string;
  author: string | null;
  coverUrl: string | null;
  difficulty: string | null;
  estimatedHours: number | null;
  chapterCount: number;
  price: string;
};

export default function CourseFinder({ options }: { options: Recommendation[] }) {
  const [selected, setSelected] = useState(options[0].slug);
  const course = options.find(item => item.slug === selected) ?? options[0];
  return (
    <div className={s.finderGrid}>
      <select
        className={s.goalSelect}
        aria-label="Choose your learning goal"
        value={course.slug}
        onChange={event => setSelected(event.target.value)}
      >
        {options.map(({ goal, slug }) => <option key={slug} value={slug}>{goal}</option>)}
      </select>
      <div className={s.goals} role="group" aria-label="Choose your learning goal">
        {options.map(({ goal, slug }) => (
          <button key={slug} onClick={() => setSelected(slug)} aria-pressed={course.slug === slug}>
            {goal}<ChevronRight size={20} aria-hidden />
          </button>
        ))}
      </div>
      <article className={s.pick} aria-live="polite" aria-atomic="true">
        <div>
          <CatalogCover key={course.slug} title={course.title} coverUrl={course.coverUrl} />
          <ul className={s.details}>
            <li>{course.price}</li>
            {course.difficulty && <li>{course.difficulty.toLowerCase()}</li>}
            {!!course.estimatedHours && <li>{course.estimatedHours} hours</li>}
            {!!course.chapterCount && <li>{course.chapterCount} chapters</li>}
          </ul>
        </div>
        <div>
          <h3>{course.title}</h3>
          {course.author && <span>By {course.author}</span>}
          <p>{course.outcome}</p>
          <Link href={`/catalog/${course.slug}`}>View course <ArrowRight size={18} aria-hidden /></Link>
        </div>
      </article>
    </div>
  );
}
