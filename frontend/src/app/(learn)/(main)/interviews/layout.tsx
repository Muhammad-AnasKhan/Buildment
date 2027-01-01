import type { ReactNode } from "react";

export default function InterviewLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-w-0 w-full [overflow-wrap:anywhere] [&_a]:underline-offset-4 [&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-offset-4 [&_a:focus-visible]:outline-primary [&_button]:min-h-11 [&_summary:focus-visible]:outline-primary [&_main]:motion-safe:animate-in [&_main]:motion-safe:fade-in [&_main]:motion-safe:duration-200">
      {children}
    </div>
  );
}
