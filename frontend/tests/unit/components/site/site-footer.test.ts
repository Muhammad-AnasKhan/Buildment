import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { SiteFooter } from "@/components/site/site-footer";

it("states the current year", () => {
  expect(renderToStaticMarkup(createElement(SiteFooter))).toContain(`© ${new Date().getFullYear()} Edorax`);
});
