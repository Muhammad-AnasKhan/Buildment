import { describe, expect, it } from "vitest";
import { forPhone, lessonBody, lessonPage } from "../src/lib/lesson-text";

const show = (source: string) => lessonBody(forPhone(source));

describe("what is kept on the phone", () => {
  it("cuts out every block that holds an answer, whichever way it is written", () => {
    const source = [
      "---\ntitle: Secret front matter\n---",
      "Before.",
      '```quiz\nquestion: "Why?"\ncorrect: 2\nexplanations:\n  - "ANSWER one"\n```',
      '```openquestion\nmodelAnswer: "ANSWER two"\n```',
      '<Predict prompt="Guess" options={[{ id: "a", label: "x > y" }]} explanation="ANSWER three" />',
      "<AiInterview>\nANSWER four\n</AiInterview>",
      '&lt;Quiz explanation="ANSWER five" /&gt;',
      "~~~capstone\nrubric: ANSWER six\n~~~",
      "After.",
    ].join("\n\n");
    const kept = forPhone(source);
    expect(kept).not.toMatch(/ANSWER|Secret/);
    expect(kept).toContain("Before.");
    expect(kept).toContain("After.");
  });

  it("drops the rest when such a block never ends", () => {
    expect(forPhone("Fine.\n\n```quiz\ncorrect: 1\n\nANSWER")).not.toContain("ANSWER");
    expect(forPhone('Fine.\n\n<Quiz explanation="ANSWER')).not.toContain("ANSWER");
    expect(forPhone("Fine.\n\n<Quiz>\nANSWER")).toMatch(/^Fine\./);
    expect(forPhone("Fine.\n\n<Quiz>\nANSWER")).not.toContain("ANSWER");
  });

  it("leaves ordinary code alone", () => {
    const source = "```python\nquiz = '<Quiz-ish>'\n```";
    expect(forPhone(source)).toBe(source);
  });
});

describe("reading a lesson without internet", () => {
  it("shows text, tables, code and task lists", () => {
    const html = show("## Title\n\nSome **bold** and `a < b`.\n\n| A | B |\n|---|---|\n| one<br/>two | 3 |\n\n- [ ] tick me\n\n```js\nif (a < b) {}\n```");
    for (const part of ["<h2>Title</h2>", "<strong>bold</strong>", "<code>a &lt; b</code>", "one<br>two", "\u2610 tick me", "if (a &lt; b) {}"]) expect(html).toContain(part);
  });

  it("keeps the words inside a block, also when blocks sit in blocks", () => {
    const html = show('<Steps title="Do it">\n<Step title="First" stepNumber="1">\n\nRun `ls`.\n\n<Callout type="warning" title="Careful">\nNot *there*.\n</Callout>\n\n</Step>\n</Steps>\n\n<GoDeeper title="More">\n\nDeep.\n\n</GoDeeper>');
    for (const part of ["Do it", "1. First", "<code>ls</code>", 'class="box careful"', "<em>there</em>", "<summary>More</summary>", "Deep."]) expect(html).toContain(part);
  });

  it("keeps a word's meaning inside its sentence", () => {
    expect(show('They meet in a <GlossaryTerm term="debrief" definition="A short meeting." /> later.')).toBe('<p>They meet in a <b>debrief</b> <span class="quiet">(A short meeting)</span> later.</p>\n');
  });

  it("reads lists written as data", () => {
    const html = show(`<ChapterRecap points={["One > two", 'It\\'s "fine"', \`three\`]} />\n\n<Roadmap title="Plan" milestones={[{id:"m1",title:"1. Start",description:"Go.",},]} />`);
    for (const part of ["<li>One &gt; two</li>", "It's &quot;fine&quot;", "<li>three</li>", "<b>Start</b> Go."]) expect(html).toContain(part);
  });

  it("says what needs the internet, and counts repeats", () => {
    const html = show('<VideoBlock title="Watch this" sourceUrl="https://x.test/a.mp4" />\n\nText.\n\n<Quiz id="1" />\n\n<Quiz id="2" />\n\n```flow\ntitle: The path\nA -> B\n```\n\n```canvas\nrenderer: plot\n```');
    for (const part of ["Video: <b>Watch this</b>", "2 quiz questions", "Diagram: <b>The path</b>", "Something to try", "Needs the internet"]) expect(html).toContain(part);
    expect(html).not.toMatch(/x\.test|renderer|A -&gt; B/);
  });

  it("never runs or loads anything", () => {
    const html = lessonPage('A <b>"title"</b>', forPhone("<script>alert(1)</script>\n\n[x](javascript:alert(1))\n\n![pic](https://x.test/p.png)\n\n<Callout title={(() => alert(1))()}>\nHi\n</Callout>\n\n{/* a note for authors */}"));
    expect(html).not.toMatch(/<script|<img|href="javascript|author/);
    expect(html).toContain("default-src 'none'");
    expect(html).toContain("&lt;b&gt;");
    expect(html).toContain("Hi");
  });

  it("shows a tag inside code as code, and the words of a tag it does not know", () => {
    const html = show("Use `<Callout>` here.\n\n```jsx\n<Quiz2 />\n```\n\n<BrandNew title=\"New\">\n\nStill readable.\n\n</BrandNew>");
    for (const part of ["<code>&lt;Callout&gt;</code>", "&lt;Quiz2 /&gt;", "Still readable."]) expect(html).toContain(part);
  });
});
