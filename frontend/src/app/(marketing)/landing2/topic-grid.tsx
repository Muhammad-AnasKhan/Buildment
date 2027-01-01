"use client";

import Link from "next/link";
import { Fragment, useState, type ReactNode } from "react";
import { ArrowUpRight, Minus, Plus } from "lucide-react";
import s from "./discovery.module.css";

type Topic = {
  label: string;
  icon: ReactNode;
  courses: { slug: string; title: string }[];
};

export function TopicGrid({ groups }: { groups: Topic[] }) {
  const [active, setActive] = useState<string | null>(null);
  return (
    <div className={s.subjects}>
      {groups.map(({ label, icon, courses }, index) => {
        const open = active === label;
        const id = `subject-${index}`;
        return (
          <Fragment key={label}>
            <button
              id={id}
              className={s.topic}
              aria-expanded={open}
              aria-controls={open ? `${id}-courses` : undefined}
              onClick={event => {
                const button = event.currentTarget;
                setActive(open ? null : label);
                // Closing a panel above this button changes its position.
                requestAnimationFrame(() => {
                  if (button.getBoundingClientRect().top < 72) {
                    button.scrollIntoView({ block: "start" });
                  }
                });
              }}
            >
              {icon}
              <span>{label} <small>{courses.length} {courses.length === 1 ? "course" : "courses"}</small></span>
              {open ? <Minus size={18} aria-hidden /> : <Plus size={18} aria-hidden />}
            </button>
            {open && (
              <section className={s.topicPanel} id={`${id}-courses`} aria-labelledby={id}
                onKeyDown={event => {
                  if (event.key === "Escape") {
                    setActive(null);
                    document.getElementById(id)?.focus();
                  }
                }}>
                <h3>{label} courses</h3>
                <ul>
                  {courses.map(({ slug, title }) => (
                    <li key={slug}>
                      <Link href={`/catalog/${slug}`}>{title}<ArrowUpRight size={17} aria-hidden /></Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </Fragment>
        );
      })}
    </div>
  );
}
