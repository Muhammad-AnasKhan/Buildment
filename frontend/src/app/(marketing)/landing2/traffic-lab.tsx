"use client";

import { useState } from "react";
import { Globe, Network, Power, Server } from "lucide-react";
import s from "./page.module.css";

export default function TrafficLab() {
  const [offline, setOffline] = useState(false);
  return (
    <section aria-label="Load balancing simulation">
      <div className={s.board} data-offline={offline} aria-hidden>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" fill="none">
          <path d="M16 50H59 M59 50H81 M59 50V24Q59 20 63 20H81" />
          <path className={s.branch} d="M59 50V76Q59 80 63 80H81" />
        </svg>
        <div className={s.node} style={{ left: "16%" }}>
          <Globe /><span>Users<small>120 req/s</small></span>
        </div>
        <div className={s.node} style={{ left: "44%" }}>
          <Network /><span>Load balancer</span>
        </div>
        {["A", "B", "C"].map((name, i) => {
          const down = offline && i === 2;
          return (
            <div key={name} className={s.machine} data-down={down} style={{ top: (20 + i * 30) + "%" }}>
              <Server />
              <div>Server {name}<small>{down ? "Offline" : offline ? "60 req/s" : "40 req/s"}</small></div>
              <i />
            </div>
          );
        })}
      </div>
      <div className={s.controls}>
        <p role="status">
          <strong>{offline ? "Traffic rerouted" : "All servers online"}</strong>
          {offline ? "A and B now handle 60 requests per second each." : "Stop one server to see where its traffic goes."}
        </p>
        <button type="button" onClick={() => setOffline(!offline)}>
          <Power size={17} aria-hidden />{offline ? "Restore C" : "Stop server C"}
        </button>
      </div>
    </section>
  );
}
