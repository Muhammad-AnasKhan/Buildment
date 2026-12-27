/** What a learner needs to know about the machine they just got, before they type. Shown above the terminal of a hosted lab. */
export function machineNotes({ topic, passedAtStart }: { topic?: string; passedAtStart: number }): string[] {
  const notes: string[] = [];
  if (passedAtStart > 0) notes.push("What you made in earlier steps is not on this new machine. If this step needs it, make it again first.");
  if (topic === "docker") notes.push("This machine has no internet. The images this lab uses are already on it, so you can skip docker pull.");
  return notes;
}
