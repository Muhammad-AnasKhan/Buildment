import { describe, expect, it } from "vitest";
import nextConfig from "../../next.config";

async function headersFor(source: string) {
  const rules = await (nextConfig as { headers: () => Promise<{ source: string; headers: { key: string; value: string }[] }[]> }).headers();
  return Object.fromEntries(rules.filter((rule) => rule.source === source).flatMap((rule) => rule.headers.map(({ key, value }) => [key, value])));
}

describe("browser safety headers on every page", () => {
  it("keeps visitors on https", async () => {
    expect((await headersFor("/:path*"))["Strict-Transport-Security"]).toBe("max-age=31536000");
  });

  it("lets only Edorax itself show a page in a frame", async () => {
    const headers = await headersFor("/:path*");
    expect(headers["X-Frame-Options"]).toBe("SAMEORIGIN");
    expect(headers["Content-Security-Policy"]).toBe("frame-ancestors 'self'");
  });

  it("stops type guessing and keeps full addresses from other sites", async () => {
    const headers = await headersFor("/:path*");
    expect(headers["X-Content-Type-Options"]).toBe("nosniff");
    expect(headers["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
  });

  it("keeps the microphone for voice practice and the camera for quizzes", async () => {
    expect((await headersFor("/:path*"))["Permissions-Policy"]).toBe("camera=(self), microphone=(self), geolocation=()");
  });

  it("does not replace the stricter policy of ai.txt", async () => {
    const rules = await (nextConfig as { headers: () => Promise<{ source: string }[]> }).headers();
    const order = rules.map((rule) => rule.source);
    expect(order.indexOf("/.well-known/ai.txt")).toBeGreaterThan(order.indexOf("/:path*"));
    expect((await headersFor("/.well-known/ai.txt"))["Content-Security-Policy"]).toBe("default-src 'none'; sandbox");
  });

  it("does not say which framework runs the site", () => {
    expect(nextConfig.poweredByHeader).toBe(false);
  });
});
