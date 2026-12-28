import MarkdownIt from "markdown-it";

// A lesson as plain reading, for when there is no internet. Lessons are markdown with component tags in it.
// The website runs those tags as code; here they are only read, so nothing in a lesson can run on the phone.
// Quizzes, videos, diagrams and labs become a short note that they need the internet.

/** Blocks that carry answers. They are cut out before a lesson is saved. */
const ANSWER_FENCES = ["quiz", "predict", "openquestion", "aiinterview", "codeexercise", "capstone", "code"];
const ANSWER_TAGS = ["Quiz", "Predict", "OpenQuestion", "AiInterview", "CodeExercise", "CapstoneCheck"];

const FENCE = /^[ \t]*(?:>[ \t]*)*(`{3,}|~{3,})[ \t]*([^\s`{]*)/;
const closes = (line: string, mark: string) => {
  const text = line.replace(/^[ \t>]*/, "").trimEnd();
  return text.length >= mark.length && [...text].every((char) => char === mark[0]);
};

/** The end of the tag that opens at `start`, past any quotes and braces in it. -1 when it never ends. */
function tagEnd(source: string, start: number): number {
  let quote: string | null = null;
  let depth = 0;
  for (let i = start; i < source.length; i++) {
    const char = source[i]!;
    if (quote) {
      if (depth > 0 && char === "\\") i += 1;
      else if (char === quote) quote = null;
    } else if (char === '"' || char === "'" || (depth > 0 && char === "`")) quote = char;
    else if (char === "{") depth += 1;
    else if (char === "}") depth -= 1;
    else if (char === ">" && depth <= 0) return i + 1;
  }
  return -1;
}

/** The lesson as it is kept on the phone: without its front matter and without anything that holds an answer. */
export function forPhone(source: string): string {
  const body = source.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "");
  const lines: string[] = [];
  let open: { mark: string; hidden: boolean } | null = null;
  for (const line of body.split(/\r?\n/)) {
    if (open) {
      if (!open.hidden) lines.push(line);
      if (closes(line, open.mark)) open = null;
      continue;
    }
    const fence = FENCE.exec(line);
    if (fence) {
      const kind = ANSWER_FENCES.indexOf(fence[2]!.toLowerCase());
      open = { mark: fence[1]!, hidden: kind >= 0 };
      lines.push(kind >= 0 ? `\n<${ANSWER_TAGS[Math.min(kind, ANSWER_TAGS.length - 1)]} />\n` : line);
    } else lines.push(line);
  }

  let text = lines.join("\n");
  const tag = new RegExp(`(?:<|&lt;)(${ANSWER_TAGS.join("|")})(?=[\\s/>&])`, "g");
  let kept = "";
  for (let match = tag.exec(text); match; match = tag.exec(text)) {
    const note = `<${match[1]} />`;
    kept += text.slice(0, match.index) + note;
    const end = tagEnd(text, tag.lastIndex);
    if (end < 0) return kept;
    let rest = text.slice(end);
    if (text[end - 2] !== "/") {
      const closing = `</${match[1]}>`;
      const at = rest.indexOf(closing);
      if (at < 0) return kept;
      rest = rest.slice(at + closing.length);
    }
    text = rest;
    tag.lastIndex = 0;
  }
  return (kept + text).replace(/\n{3,}/g, "\n\n").trim();
}

type Props = Record<string, unknown>;
type Tag = { name: string; props: Props; children: Piece[] };
type Piece = string | Tag;

/** Reads a value written as JavaScript data: quotes of any kind, lists, objects, numbers. Never runs it. */
function readValue(source: string): unknown {
  let i = 0;
  const skip = () => {
    while (/\s/.test(source[i] ?? "")) i += 1;
  };
  function value(): unknown {
    skip();
    const char = source[i];
    if (char === '"' || char === "'" || char === "`") return text(char);
    if (char === "[") return list();
    if (char === "{") return object();
    const word = /^[\w.+-]+/.exec(source.slice(i))?.[0];
    if (!word) throw new Error("not data");
    i += word.length;
    if (word === "true" || word === "false") return word === "true";
    if (word === "null" || word === "undefined") return null;
    if (Number.isNaN(Number(word))) throw new Error("not data");
    return Number(word);
  }
  function text(quote: string): string {
    let out = "";
    for (i += 1; i < source.length; i++) {
      const char = source[i]!;
      if (char === quote) return (i += 1), out;
      if (char !== "\\") {
        out += char;
        continue;
      }
      const next = source[++i] ?? "";
      if (next === "u") {
        out += String.fromCharCode(parseInt(source.slice(i + 1, i + 5), 16) || 32);
        i += 4;
      } else out += next === "n" ? "\n" : next === "t" ? "\t" : next === "r" || next === "\n" ? "" : next;
    }
    throw new Error("not data");
  }
  function list(): unknown[] {
    const out: unknown[] = [];
    for (i += 1, skip(); source[i] !== "]"; skip()) {
      out.push(value());
      skip();
      if (source[i] === ",") i += 1;
      else if (source[i] !== "]") throw new Error("not data");
    }
    i += 1;
    return out;
  }
  function object(): Props {
    const out: Props = {};
    for (i += 1, skip(); source[i] !== "}"; skip()) {
      const quote = source[i];
      let key: string;
      if (quote === '"' || quote === "'") key = text(quote);
      else {
        key = /^[\w$]+/.exec(source.slice(i))?.[0] ?? "";
        i += key.length;
      }
      skip();
      if (!key || source[i] !== ":") throw new Error("not data");
      i += 1;
      const item = value();
      if (key !== "__proto__") out[key] = item;
      skip();
      if (source[i] === ",") i += 1;
      else if (source[i] !== "}") throw new Error("not data");
    }
    i += 1;
    return out;
  }
  try {
    return value();
  } catch {
    return undefined;
  }
}

function readProps(source: string): Props {
  const props: Props = {};
  for (let i = 0; i < source.length; ) {
    const name = /^[\s/]*([A-Za-z_][\w-]*)/.exec(source.slice(i));
    if (!name) break;
    i += name[0].length;
    if (source[i] !== "=") {
      props[name[1]!] = true;
      continue;
    }
    const first = source[++i];
    if (first === '"' || first === "'") {
      const end = source.indexOf(first, i + 1);
      if (end < 0) break;
      props[name[1]!] = plain(source.slice(i + 1, end));
      i = end + 1;
    } else if (first === "{") {
      const close = braceEnd(source, i);
      if (close < 0) break;
      props[name[1]!] = readValue(source.slice(i + 1, close));
      i = close + 1;
    } else break;
  }
  return props;
}

/** The brace that closes the one at `start`, or -1. */
function braceEnd(source: string, start: number): number {
  let quote: string | null = null;
  let depth = 0;
  for (let i = start; i < source.length; i++) {
    const char = source[i]!;
    if (quote) {
      if (char === "\\") i += 1;
      else if (char === quote) quote = null;
    } else if (char === '"' || char === "'" || char === "`") quote = char;
    else if (char === "{") depth += 1;
    else if (char === "}" && --depth === 0) return i;
  }
  return -1;
}

const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
/** Undoes the few HTML escapes an attribute may hold. */
const plain = (text: string) => text.replace(/&(?:#(\d+)|(\w+));/g, (all, code: string | undefined, name: string | undefined) => (code ? String.fromCodePoint(Number(code)) : (NAMED[name ?? ""] ?? all)));

/** Splits a lesson into its text and its tags. Tags inside code stay text. */
function read(source: string): Piece[] {
  const top: Piece[] = [];
  const stack: Tag[] = [];
  let text = "";
  const into = () => stack[stack.length - 1]?.children ?? top;
  const flush = () => {
    if (text) into().push(text);
    text = "";
  };
  let fence: string | null = null;
  for (let i = 0; i < source.length; ) {
    if (i === 0 || source[i - 1] === "\n") {
      const end = source.indexOf("\n", i);
      const line = source.slice(i, end < 0 ? source.length : end);
      const opens: RegExpExecArray | null = fence === null ? FENCE.exec(line) : null;
      if (fence !== null || opens) {
        if (opens) fence = opens[1]!;
        else if (closes(line, fence!)) fence = null;
        text += line + (end < 0 ? "" : "\n");
        i += line.length + 1;
        continue;
      }
    }
    const char = source[i]!;
    if (char === "`") {
      const run = /^`+/.exec(source.slice(i))![0];
      const rest = source.slice(i + run.length);
      const paragraph = rest.search(/\n[ \t]*\n/);
      const close = new RegExp(`(?<!\`)${run}(?!\`)`).exec(paragraph < 0 ? rest : rest.slice(0, paragraph));
      const length = close ? run.length * 2 + close.index : run.length;
      text += source.slice(i, i + length);
      i += length;
      continue;
    }
    if (char === "{" && source.startsWith("{/*", i)) {
      const end = source.indexOf("*/}", i);
      i = end < 0 ? source.length : end + 3;
      continue;
    }
    if (char === "<") {
      const tag = /^<(\/?)([A-Z]\w*)/.exec(source.slice(i, i + 60));
      const end = tag ? tagEnd(source, i + tag[0].length) : -1;
      if (tag && end > 0) {
        flush();
        if (tag[1]) {
          const at = stack.findLastIndex((open) => open.name === tag[2]);
          if (at >= 0) stack.length = at;
        } else {
          const whole = source.slice(i + tag[0].length, end - 1);
          const item: Tag = { name: tag[2]!, props: readProps(whole.replace(/\/\s*$/, "")), children: [] };
          into().push(item);
          if (!whole.trimEnd().endsWith("/")) stack.push(item);
        }
        i = end;
        continue;
      }
    }
    text += char;
    i += 1;
  }
  flush();
  return top;
}

const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const words = (value: unknown): string => (typeof value === "string" ? value : typeof value === "number" ? String(value) : "");

// Finished pieces of the page wait behind a mark while the text around them is still markdown. The marks are
// characters no font or lesson uses.
const OPEN = "\uE000";
const CLOSE = "\uE001";
const MARK = /\uE000(\d+)\uE001/g;
const BREAK = "\uE002";

/** What each online-only block is called, one and many. */
const ONLINE: Record<string, [string, string]> = {
  Quiz: ["A quiz question", "quiz questions"],
  Predict: ["A quick question", "quick questions"],
  OpenQuestion: ["A written question", "written questions"],
  CodeExercise: ["A coding exercise", "coding exercises"],
  AiInterview: ["Interview practice", "interview practices"],
  CapstoneCheck: ["The project check", "project checks"],
  Video: ["A video", "videos"],
  Diagram: ["A diagram", "diagrams"],
  Interactive: ["Something to try", "things to try"],
  Picture: ["A picture", "pictures"],
};
/** In front of a title that does not say what it is the title of. */
const WORD: Partial<Record<keyof typeof ONLINE, string>> = { Video: "Video: ", Diagram: "Diagram: ", Picture: "Picture: ", Interactive: "Try it: " };
const KIND_OF: Record<string, keyof typeof ONLINE> = {
  Quiz: "Quiz", Predict: "Predict", OpenQuestion: "OpenQuestion", CodeExercise: "CodeExercise", AiInterview: "AiInterview", CapstoneCheck: "CapstoneCheck",
  Video: "Video", VideoBlock: "Video",
  MermaidDiagram: "Diagram", StateMachine: "Diagram", EntityDiagram: "Diagram", Diagram: "Diagram", VisualWalkthrough: "Diagram",
  VisualDiagram: "Picture", Image: "Picture", EcosystemGallery: "Picture",
  InteractiveCanvas: "Interactive", Lab: "Interactive", HtmlPreview: "Interactive", RunnableJs: "Interactive",
};
const FENCE_KIND: Record<string, keyof typeof ONLINE> = {
  video: "Video", mermaid: "Diagram", flow: "Diagram", sequence: "Diagram", diagram: "Diagram", walkthrough: "Diagram", roadmap: "Diagram",
  canvas: "Interactive", lab: "Interactive", preview: "Interactive",
};

const md = new MarkdownIt({ html: false, linkify: false });
md.renderer.rules.fence = (tokens, index) => {
  const { info, content } = tokens[index]!;
  const kind = FENCE_KIND[info.trim().split(/[\s{]/)[0]!.toLowerCase()];
  return kind ? online(kind, /^\s*title:[ \t]*(.+)$/m.exec(content)?.[1]?.trim().replace(/^(["'])(.*)\1$/, "$2")) : `<pre><code>${escape(content)}</code></pre>\n`;
};
md.renderer.rules.image = (tokens, index) => `<span class="online" data-kind="Picture">${escape(tokens[index]!.content || "A picture")}</span>`;

const inline = (value: unknown) => md.renderInline(words(value)).replaceAll(BREAK, "<br>");
const online = (kind: keyof typeof ONLINE, title = "") => `<div class="online" data-kind="${kind}">${escape(title)}</div>\n`;

/** Several quiz questions in a row are one note with a number. */
function gather(html: string): string {
  return html.replace(/(?:<div class="online" data-kind="\w+">[^<]*<\/div>\s*)+/g, (run) => {
    const notes = [...run.matchAll(/data-kind="(\w+)">([^<]*)</g)].map(([, kind, title]) => ({ kind: kind as keyof typeof ONLINE, title: title! }));
    const rows: { kind: keyof typeof ONLINE; title: string; count: number }[] = [];
    for (const note of notes) {
      const last = rows[rows.length - 1];
      if (last && last.kind === note.kind && !last.title && !note.title) last.count += 1;
      else rows.push({ ...note, count: 1 });
    }
    return `<div class="online">${rows.map(({ kind, title, count }) => `<p>${title ? `${WORD[kind] ?? ""}<b>${title}</b>` : count > 1 ? `${count} ${ONLINE[kind]![1]}` : ONLINE[kind]![0]}</p>`).join("")}<p class="why">Needs the internet</p></div>\n`;
  });
}

const box = (title: unknown, body: string, kind = "") => `<section class="box ${kind}">${words(title) ? `<h4>${inline(title)}</h4>` : ""}${body}</section>\n`;
const code = (text: string) => `<pre><code>${escape(text)}</code></pre>\n`;
const list = (items: unknown, tag = "ul") => (Array.isArray(items) ? `<${tag}>${items.map((item) => `<li>${inline(item)}</li>`).join("")}</${tag}>` : "");
const paragraph = (value: unknown, label = "") => (words(value) ? `<p>${label ? `<b>${label}</b> ` : ""}${inline(value)}</p>` : "");
const rawText = (pieces: Piece[]): string => pieces.map((piece) => (typeof piece === "string" ? piece : rawText(piece.children))).join("").trim();

function element({ name, props, children }: Tag): string {
  const body = () => page(children);
  const kind = KIND_OF[name];
  if (kind) return online(kind, words(props.title) || (kind === "Picture" ? words(props.alt) : "")) + paragraph(props.legend) + (children.length ? body() : "");
  switch (name) {
    case "GlossaryTerm":
      return `<b>${inline(props.term) || body()}</b>${words(props.definition) ? ` <span class="quiet">(${inline(words(props.definition).replace(/\.\s*$/, ""))})</span>` : ""}`;
    case "Callout":
      return box(props.title, body(), words(props.type) === "warning" || words(props.type) === "danger" ? "careful" : "");
    case "GoDeeper":
    case "FaqItem":
      return `<details><summary>${inline(props.title ?? props.question) || "Go deeper"}</summary>${body()}${paragraph(props.answer)}</details>\n`;
    case "Step":
      return `<h3>${words(props.stepNumber) ? `${words(props.stepNumber)}. ` : ""}${inline(props.title)}</h3>\n${body()}`;
    case "LearningObjectives":
      return box(props.title ?? "What you will learn", list(props.items ?? props.objectives));
    case "ChapterRecap":
      return box(props.title ?? "In short", list(props.points ?? props.items) + body());
    case "BigWordAlert":
      return box(props.term, paragraph(props.plainEnglish ?? props.definition) + paragraph(props.whyItMatters, "Why it matters:") + paragraph(props.example, "Example:") + body());
    case "RealWorldEvent":
      return box(props.title, `${words(props.when) ? `<p class="quiet">${inline(props.when)}</p>` : ""}${paragraph(props.summary)}${body()}`);
    case "InterestingRead":
      return box(props.title, paragraph(props.hook) + body());
    case "MustRead":
    case "MandatoryReadCard":
      return box(props.title, `${paragraph(props.description)}${/^https?:/.test(words(props.url)) ? `<p><a href="${escape(words(props.url))}">${inline(props.source) || "Open the article"}</a></p>` : ""}${body()}`);
    case "ProjectPreview":
      return box(props.title ?? "What you will build", paragraph(props.description ?? props.summary) + list(props.features) + body());
    case "ArchNode":
      return paragraph(props.layer).replace("<p>", '<p class="label">') + body();
    case "CompareColumn":
      return box(props.label ?? props.title, body());
    case "TraceRequest":
      return `<h4>${inline(props.title)}</h4><ol>${body()}</ol>\n`;
    case "TraceStep":
      return `<li><b>${inline(props.actor)}${words(props.actor) && words(props.label) ? ": " : ""}${inline(props.label)}</b>${paragraph(props.detail)}${body()}</li>`;
    case "FileTree": {
      const files = children.filter((piece): piece is Tag => typeof piece !== "string").map((file) => `  ${words(file.props.path ?? file.props.name)}`);
      return (words(props.title) ? `<h4>${inline(props.title)}</h4>` : "") + code([words(props.root), ...files].filter(Boolean).join("\n"));
    }
    case "TerminalBlock": {
      const lines = children.filter((piece): piece is Tag => typeof piece !== "string").map((line) => (line.props.type === "prompt" ? "$ " : "") + rawText(line.children));
      return (words(props.title) ? `<h4>${inline(props.title)}</h4>` : "") + code(lines.join("\n") || rawText(children));
    }
    case "DiffBlock":
      return `${words(props.title) ? `<h4>${inline(props.title)}</h4>` : ""}<p class="label">Before</p>${code(words(props.before))}<p class="label">After</p>${code(words(props.after))}`;
    case "ApiRequest": {
      const sent = `${words(props.method)} ${words(props.url)}`.trim();
      const answer = words(props.responseBody);
      return paragraph(props.label) + code([sent, words(props.requestBody ?? props.body)].filter(Boolean).join("\n\n")) + (answer || words(props.responseStatus) ? `<p class="label">Answer ${escape(words(props.responseStatus))}</p>${code(answer)}` : "");
    }
    case "Roadmap": {
      const stops = Array.isArray(props.milestones ?? props.phases) ? ((props.milestones ?? props.phases) as Props[]) : [];
      return box(props.title, `<ol>${stops.map((stop) => `<li><b>${inline(words(stop?.title).replace(/^\d+\.\s*/, ""))}</b> ${inline(stop?.description)}</li>`).join("")}</ol>`);
    }
    case "Checklist":
      return list(Array.isArray(props.items) ? props.items.map((item) => (typeof item === "string" ? item : words((item as Props)?.label))) : []);
    case "PendingBlock":
    case "PendingBlockCard":
    case "Metadata":
      return "";
    default:
      // Steps, FaqGroup, ComparePanel and anything newer than this app: its title and its words.
      return (words(props.title) ? `<h4>${inline(props.title)}</h4>\n` : "") + body();
  }
}

/** Tags that stand in the middle of a sentence. */
const INLINE = new Set(["GlossaryTerm"]);

function page(pieces: Piece[]): string {
  const done: string[] = [];
  let source = "";
  for (const piece of pieces) {
    if (typeof piece === "string") {
      source += piece;
      continue;
    }
    const mark = `${OPEN}${done.push(element(piece)) - 1}${CLOSE}`;
    source += INLINE.has(piece.name) ? mark : `\n\n${mark}\n\n`;
  }
  const text = source.replace(/<br\s*\/?>/g, BREAK).replace(/^([ \t]*(?:[-*+]|\d+\.)[ \t]+)\[([ xX])\][ \t]+/gm, (_all, bullet: string, tick: string) => `${bullet}${tick === " " ? "\u2610" : "\u2611"} `);
  return md
    .render(text)
    .replace(/<p>\s*(\uE000\d+\uE001)\s*<\/p>/g, (all, mark: string) => (INLINE.has(tagAt(pieces, mark)) ? all : mark))
    .replace(MARK, (_all, index: string) => done[Number(index)] ?? "")
    .replaceAll(BREAK, "<br>");
}
const tagAt = (pieces: Piece[], mark: string) => pieces.filter((piece): piece is Tag => typeof piece !== "string")[Number(mark.slice(1, -1))]?.name ?? "";

export function lessonBody(source: string): string {
  return gather(page(read(source.replace(/[\uE000-\uE002]/g, "").replace(/&lt;(\/?[A-Z]\w*)((?:(?!&lt;|<)[\s\S])*?)(?:&gt;|>)/g, "<$1$2>"))));
}

const STYLE = `
:root{color-scheme:light}
*{box-sizing:border-box}
body{margin:0;padding:20px 20px 48px;background:#fff;color:#0A0F2C;font:17px/1.6 system-ui,-apple-system,Roboto,sans-serif;overflow-wrap:break-word;-webkit-text-size-adjust:100%}
main{max-width:640px;margin:0 auto}
h1{font-size:26px;line-height:1.25;margin:0 0 20px;letter-spacing:-.02em}
h2{font-size:21px;line-height:1.3;margin:36px 0 10px}
h3{font-size:18px;line-height:1.35;margin:28px 0 8px}
h4{font-size:17px;line-height:1.4;margin:0 0 6px}
p,ul,ol,pre,table,blockquote,details,section,div.online{margin:0 0 16px}
ul,ol{padding-left:24px}
li{margin:0 0 6px}
li>p{margin:0 0 6px}
a{color:#2434E0}
code{font:14px/1.55 ui-monospace,Menlo,Consolas,monospace;background:#E8EBFF;border-radius:3px;padding:1px 4px}
pre{overflow-x:auto;background:#0A0F2C;color:#F6F7FB;border-radius:4px;padding:14px}
pre code{background:none;padding:0;color:inherit}
.scroll{overflow-x:auto;margin:0 0 16px}
table{border-collapse:collapse;font-size:15px;line-height:1.45;margin:0;overflow-wrap:normal}
th,td{border:1px solid #DCE0F2;padding:8px 10px;text-align:left;vertical-align:top;min-width:96px}
th{background:#F6F7FB}
blockquote{border-left:3px solid #2434E0;padding-left:14px;margin-left:0}
.box{background:#E8EBFF;border-radius:4px;padding:16px}
.box.careful{background:#FFF4D1}
.box>:last-child,.online>:last-child,details>:last-child{margin-bottom:0}
details{border:1px solid #DCE0F2;border-radius:4px;padding:0 16px}
details[open]{padding-bottom:16px}
summary{font-weight:600;padding:13px 0;cursor:pointer}
div.online{border:1px dashed #7A8BFF;border-radius:4px;padding:14px 16px}
.online p{margin:0 0 4px}
.quiet,.why{color:#46507A}
.why{font-size:15px}
.label{font-weight:600;margin-bottom:6px}
hr{border:0;border-top:1px solid #DCE0F2;margin:28px 0}
`;

/** The whole page. Its own rules forbid scripts, and anything from the internet. */
export function lessonPage(title: string, source: string): string {
  const body = lessonBody(source).replaceAll("<table>", '<div class="scroll"><table>').replaceAll("</table>", "</table></div>");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>${escape(title)}</title><style>${STYLE}</style></head><body><main><h1>${escape(title)}</h1>${body}</main></body></html>`;
}
