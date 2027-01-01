"use client";

import { useState, type ComponentProps } from "react";
import { CourseCover } from "@/components/learn/course-cover";

export function CatalogCover(props: ComponentProps<typeof CourseCover>) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const url = props.coverUrl;
  if (!url || failedUrl === url) return <CourseCover {...props} coverUrl={null} />;

  return (
    <div
      style={{ display: "contents" }}
      onErrorCapture={() => setFailedUrl(url)}
      ref={element => {
        // The image may have failed before React attached its error handler.
        const image = element?.querySelector("img");
        if (image?.complete && !image.naturalWidth) setFailedUrl(url);
      }}
    >
      <CourseCover {...props} />
    </div>
  );
}
