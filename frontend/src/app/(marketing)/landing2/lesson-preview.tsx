"use client";

import { useState } from "react";
import { MessageSquare, Workflow } from "lucide-react";
import TrafficLab from "./traffic-lab";
import s from "./page.module.css";

const choices = [
  ["Any thoughts on the report?", "Say what kind of feedback you need and when you need it."],
  ["Could you check the sales figures by 3 pm today?", "Exactly. Your teammate knows what to check and when to reply."],
  ["Please review this as soon as possible.", "“As soon as possible” can mean different things. Give a specific deadline."],
];

export default function LessonPreview() {
  const [technical, setTechnical] = useState(false);
  const [answer, setAnswer] = useState<number | null>(null);

  return (
    <section id="preview" className={s.lab} aria-label="Try a lesson" tabIndex={-1}>
      <div className={s.bar}>
        <button aria-pressed={!technical} onClick={() => setTechnical(false)}>
          <MessageSquare size={18} aria-hidden /> Communication
        </button>
        <button aria-pressed={technical} onClick={() => setTechnical(true)}>
          <Workflow size={18} aria-hidden /> System design
        </button>
      </div>
      {technical ? <TrafficLab /> : (
        <>
          <div className={s.quiz}>
            <h2>Which email makes the request clearest?</h2>
            {choices.map(([text], index) => (
              <button key={text} aria-pressed={answer === index} onClick={() => setAnswer(index)}>
                <span aria-hidden>{String.fromCharCode(65 + index)}</span>{text}
              </button>
            ))}
          </div>
          <div className={s.controls}>
            <p role="status">
              <strong>{answer === null ? "Choose an answer" : answer === 1 ? "Correct" : "Try again"}</strong>
              {answer === null ? "Get instant feedback. No account needed." : choices[answer][1]}
            </p>
            {answer !== null && <button onClick={() => setAnswer(null)}>Reset lesson</button>}
          </div>
        </>
      )}
    </section>
  );
}
