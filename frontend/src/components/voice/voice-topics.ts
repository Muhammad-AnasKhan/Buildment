import type { VoiceBoard } from "@/shared/voice/schema";
import type { VoiceMode } from "@/shared/voice/modes";

// The topics a learner can pick for a call, for each mode. To add one, add it here: the pages list whatever is in this file.

export type VoiceTopic = {
  id: string;
  label: string;
  title: string;
  topic: string;
  opening?: string;
  initialBoard?: VoiceBoard | null;
};

const MODE_PRESETS: Record<VoiceMode, VoiceTopic[]> = {
  "learn-new": [
    {
      id: "system-design",
      label: "System Design",
      title: "System Design voice tutor",
      topic: "Load balancers, caching, and horizontal scaling",
      opening: "Hi, I am your System Design tutor. What do you already know about load balancers and caching, and what feels fuzzy?",
      initialBoard: {
        kind: "diagram",
        title: "Web traffic path",
        nodes: ["Client", "Load Balancer", "App Servers", "Database"],
        highlightIndex: 1,
        caption: "Requests arrive at the load balancer before reaching your app servers.",
      },
    },
    {
      id: "networking",
      label: "Networking",
      title: "Networking voice tutor",
      topic: "DNS resolution, IP routing, and debugging connectivity",
      opening: "Hi, I am your Networking tutor. Have you ever traced why a website fails to load? Tell me what you already know about DNS and IP addresses.",
      initialBoard: {
        kind: "terminal",
        title: "Network checks",
        lines: [
          { prompt: true, text: "ip addr show" },
          { text: "inet 192.168.1.23/24" },
          { prompt: true, text: "ping -c 1 1.1.1.1" },
          { text: "64 bytes from 1.1.1.1: time=18 ms" },
          { prompt: true, text: "nslookup edorax.com" },
          { text: ";; connection timed out" },
        ],
      },
    },
    {
      id: "ai-engineering",
      label: "AI Engineering",
      title: "AI Engineering voice tutor",
      topic: "Evaluating RAG pipelines and reducing hallucinations",
      opening: "Hi, I am your AI Engineering tutor. What have you built or tried with LLMs so far, and how do you check if a prompt change helped?",
      initialBoard: {
        kind: "code",
        title: "eval.py",
        lines: [
          "def score(answer, case):",
          "    hits = [f for f in case.facts if f in answer]",
          "    return len(hits) / len(case.facts)",
          "",
          "before = run_eval(old_pipeline, cases)  # 0.62",
          "after = run_eval(new_pipeline, cases)   # 0.71",
        ],
      },
    },
  ],
  scenario: [
    {
      id: "checkout-spike",
      label: "Checkout latency spike",
      title: "Incident scenario: Checkout latency spike",
      topic: "Production checkout p95 jumped from 180ms to 2.4s right after a release while DB CPU hit 96%.",
      opening: "Alert just fired: checkout latency jumped from 180ms to 2.4 seconds ten minutes after a release, and database CPU is at 96 percent. What is the first thing you check?",
      initialBoard: {
        kind: "terminal",
        title: "Incident snapshot",
        lines: [
          { text: "ALERT: checkout_p95 = 2420ms (baseline 180ms)" },
          { text: "DB primary CPU: 96% | active_connections: 480/500" },
          { text: "Deploy: api-v2.14.0 rolled out 10m ago" },
        ],
      },
    },
    {
      id: "cache-stampede",
      label: "Cache stampede",
      title: "Incident scenario: Cache stampede",
      topic: "Your Redis cluster restarted during peak traffic and read queries are hammering Postgres.",
      opening: "Your Redis cache just restarted during peak hour, and traffic is hitting Postgres directly. Error rates are climbing fast. What move do you make first?",
      initialBoard: {
        kind: "diagram",
        title: "Traffic under cache miss",
        nodes: ["Users", "API Tier", "Empty Cache", "Postgres Primary"],
        highlightIndex: 3,
        caption: "Every cache miss falls straight through to the primary database.",
      },
    },
  ],
  interview: [
    {
      id: "backend-system-design",
      label: "Backend & System Design",
      title: "Mock interview: Backend & System Design",
      topic: "Designing reliable APIs, data modeling, scaling bottlenecks, and trade-offs",
      opening: "Welcome to your mock interview. Tell me about a backend system or feature you built recently, and walk me through one hard scaling or reliability trade-off you had to make.",
    },
    {
      id: "behavioral-ownership",
      label: "Behavioral & Ownership",
      title: "Mock interview: Ownership & Debugging",
      topic: "Handling ambiguity, debugging tough production bugs, and working across a team",
      opening: "Thanks for joining. Tell me about a time a bug or project went off track. How did you diagnose what happened, and what did you change afterward?",
    },
  ],
  exercise: [
    {
      id: "rate-limiter-walkthrough",
      label: "Design a rate limiter",
      title: "Exercise walkthrough: Rate limiter",
      topic: "Walk through designing a per-user API rate limiter supporting 100 requests per minute across multiple servers.",
      opening: "Let us work through designing a per-user API rate limiter for 100 requests per minute across multiple servers. How would you track request counts first?",
      initialBoard: {
        kind: "notes",
        title: "Exercise prompt",
        items: [
          "Limit each user to 100 requests per minute.",
          "Requests can hit any of 5 stateless API servers.",
          "Decide what happens at the window boundary.",
        ],
      },
    },
    {
      id: "sql-index-tuning",
      label: "Slow SQL query",
      title: "Exercise walkthrough: Slow SQL query",
      topic: "An orders table with 10M rows takes 4 seconds to filter by customer_id and sort by created_at DESC.",
      opening: "You have a 10-million-row orders table and a query filtering by customer_id and sorting by created_at descending takes 4 seconds. What do you inspect first?",
    },
  ],
  recall: [
    {
      id: "http-and-rest",
      label: "HTTP & REST fundamentals",
      title: "Recall drill: HTTP & REST",
      topic: "HTTP status codes, idempotency, caching headers, and safe methods",
      opening: "No notes for this one. In your own words, what makes an HTTP method idempotent, and which methods have that property?",
    },
    {
      id: "database-transactions",
      label: "Database transactions",
      title: "Recall drill: Database transactions",
      topic: "ACID properties, isolation levels, dirty reads, and optimistic vs pessimistic locking",
      opening: "Quick memory check: explain what each letter in ACID stands for, and give a one-sentence example of isolation.",
    },
  ],
};


// More topics per mode, so there is always something to pick without typing.
const EXTRA_PRESETS: Record<VoiceMode, VoiceTopic[]> = {
  "learn-new": [
    {
      id: "git-basics",
      label: "Git and version control",
      title: "Git voice tutor",
      topic: "Commits, branches, merging, and fixing merge conflicts",
      opening: "Hi, I am your Git tutor. Have you used Git before? Tell me what you already know about commits and branches.",
    },
    {
      id: "linux-shell",
      label: "Linux and the shell",
      title: "Linux voice tutor",
      topic: "Files, permissions, pipes, and processes in the terminal",
      opening: "Hi, I am your Linux tutor. Which terminal commands do you already use, and which ones feel unclear?",
    },
    {
      id: "sql-basics",
      label: "SQL basics",
      title: "SQL voice tutor",
      topic: "Select, joins, grouping, and when an index helps",
      opening: "Hi, I am your SQL tutor. Have you written a query before? Tell me what you already know about tables and joins.",
    },
    {
      id: "js-async",
      label: "JavaScript async",
      title: "JavaScript voice tutor",
      topic: "Callbacks, promises, async and await, and the event loop",
      opening: "Hi, I am your JavaScript tutor. What do you already know about promises and async code?",
    },
  ],
  scenario: [
    {
      id: "bad-deploy",
      label: "Bad deploy, roll back?",
      title: "Incident scenario: Bad deploy",
      topic: "A release broke login for 20 percent of users. Decide whether to roll back or patch forward.",
      opening: "A release went out 15 minutes ago and 20 percent of users cannot log in. Support tickets are coming in. What do you do first?",
    },
    {
      id: "disk-full",
      label: "Disk full on a server",
      title: "Incident scenario: Disk full",
      topic: "A production server is at 100 percent disk and the app has stopped writing logs.",
      opening: "A production server just hit 100 percent disk and the app stopped writing logs. What do you check first?",
    },
    {
      id: "leaked-key",
      label: "Leaked API key",
      title: "Incident scenario: Leaked key",
      topic: "A secret API key was pushed to a public repository an hour ago.",
      opening: "You just found out that a secret API key was pushed to a public repository an hour ago. What are your first steps?",
    },
  ],
  interview: [
    {
      id: "frontend-react",
      label: "Frontend and React",
      title: "Mock interview: Frontend and React",
      topic: "Components, state, rendering performance, and browser basics",
      opening: "Welcome to your mock interview. Tell me about a frontend feature you built, and how you managed its state.",
    },
    {
      id: "sql-data",
      label: "SQL and data",
      title: "Mock interview: SQL and data",
      topic: "Writing queries, joins, indexes, and data modeling choices",
      opening: "Welcome to your mock interview. Tell me about a database design you worked on and one choice you would change.",
    },
    {
      id: "devops-cloud",
      label: "DevOps and cloud",
      title: "Mock interview: DevOps and cloud",
      topic: "Deploys, containers, monitoring, and keeping services up",
      opening: "Welcome to your mock interview. Tell me how you ship a change to production and how you know it is healthy.",
    },
  ],
  exercise: [
    {
      id: "url-shortener",
      label: "Design a URL shortener",
      title: "Exercise walkthrough: URL shortener",
      topic: "Walk through designing a service that turns long links into short ones and redirects fast.",
      opening: "Let us design a URL shortener. How would you create the short code for a long link?",
    },
    {
      id: "debounce",
      label: "Write a debounce function",
      title: "Exercise walkthrough: Debounce",
      topic: "Explain how to write a debounce function and when you would use it.",
      opening: "Let us write a debounce function together. In your own words, what should it do?",
    },
  ],
  recall: [
    {
      id: "git-commands",
      label: "Git commands",
      title: "Recall drill: Git commands",
      topic: "Common Git commands, what they change, and how to undo mistakes",
      opening: "No notes for this one. What is the difference between git merge and git rebase?",
    },
    {
      id: "linux-commands",
      label: "Linux commands",
      title: "Recall drill: Linux commands",
      topic: "Everyday shell commands, file permissions, and pipes",
      opening: "Quick memory check: what does chmod 755 do to a file?",
    },
    {
      id: "css-layout",
      label: "CSS layout",
      title: "Recall drill: CSS layout",
      topic: "Flexbox, grid, the box model, and positioning",
      opening: "No notes for this one. When would you choose grid over flexbox?",
    },
  ],
};

/** Every topic of a mode, in the order the page shows them. */
export function topicsFor(mode: VoiceMode): VoiceTopic[] {
  return [...MODE_PRESETS[mode], ...EXTRA_PRESETS[mode]];
}
