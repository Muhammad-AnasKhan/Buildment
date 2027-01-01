export default function Loading() {
  return <div className="mx-auto max-w-4xl space-y-5 px-4 py-10" role="status">
    <p>Loading interview details…</p>
    <div aria-hidden className="h-32 rounded-xl border bg-muted motion-safe:animate-pulse" />
  </div>;
}
