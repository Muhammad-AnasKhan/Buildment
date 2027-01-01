"use client";

import { useState } from "react";
import { BookOpen, Bot, Network, Terminal, MessagesSquare, GraduationCap, Play, Expand } from "lucide-react";
import s from "./discovery.module.css";

const clips = [
  { name: "Course player", file: "demo-courses", Icon: BookOpen, text: "Follow a lesson from the opening question through the reading, exercise and progress check." },
  { name: "Visual labs", file: "demo-visual-labs", Icon: Network, text: "Connect the parts of a system and run the checks to find where it fails under load." },
  { name: "AI tutor", file: "demo-ai", Icon: Bot, text: "Ask a question about a chapter and see how the tutor uses the lesson to explain the answer." },
  { name: "Terminal labs", file: "edorax-desktop-labs", Icon: Terminal, text: "Run commands in a Linux workspace and watch the checks respond." },
  { name: "Mock interviews", file: "feature-ai-interview", Icon: MessagesSquare, text: "Work through a mock interview and review written feedback on your answers." },
  { name: "Instructor tools", file: "feature-instructors", Icon: GraduationCap, text: "See how instructors review draft feedback before sharing it with learners." },
];

export function WatchDemo() {
  return (
    <a href="#tour" onClick={event => {
      const player = document.querySelector<HTMLVideoElement>("#tour video");
      if (!player || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      player.focus({ preventScroll: true });
      player.scrollIntoView({ block: "center" });
      void player.play().catch(() => {
        // Native controls remain available when the browser blocks playback.
      });
    }}><Play size={17} aria-hidden /> Watch demo</a>
  );
}

export function ProductTour() {
  const [active, setActive] = useState(0);
  const [failed, setFailed] = useState(false);
  const { file, text, name } = clips[active];
  return (
    <section className={s.white} id="tour" aria-labelledby="tour-title">
      <div className={s.wrap}>
        <div className={s.label}>Product tour</div>
        <h2 id="tour-title">See Edorax in action</h2>
        <div className={s.tour}>
          <div className={s.switcher} role="group" aria-label="Choose a recording">
            {clips.map(({ name, Icon }, i) => (
              <button key={name} aria-pressed={i === active} onClick={() => {
                setActive(i);
                setFailed(false);
              }}>
                <Icon size={21} aria-hidden />{name}
              </button>
            ))}
          </div>
          <figure className={s.screen}>
            <video key={file} controls playsInline preload="none" poster={`/video/${file}.webp`}
              aria-label={name} src={`/video/${file}.mp4`} onError={() => setFailed(true)}>
              <track kind="captions" label="English" srcLang="en" src={`/video/${file}.vtt`} />
            </video>
            <figcaption aria-live="polite">
              {failed ? <a href={`/video/${file}.mp4`}>Open the recording directly</a> : text}
              <a href={`/video/${file}.webp`} target="_blank" rel="noopener noreferrer">
                <Expand size={16} aria-hidden /> View screenshot
              </a>
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}
