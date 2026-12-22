import { describe, expect, it } from "vitest";
import { getLandingPage, landingPages } from "../shared/landingSeo";
import vercel from "../vercel.json";

describe("workshop query-based share metadata", () => {
  it("uses the experience title for its public URL and tracking parameters", () => {
    const experience = getLandingPage("/crystal-workshop", "?tab=experience&utm_source=line");
    expect(experience?.title).toBe("桃園生命靈數水晶手鍊體驗課｜LaFleur Crystal");
    expect(experience?.path).toBe("/crystal-workshop?tab=experience");
    expect(getLandingPage("/crystal-workshop", "")?.title).toBe("水晶創業全科班｜LaFleur Crystal");
    expect(getLandingPage("/crystal-workshop", "?tab=entrepreneur")?.title).toBe("水晶創業全科班｜LaFleur Crystal");
  });

  it("routes the experience query before the default without a filesystem shadow", () => {
    const routes = vercel.rewrites.filter(route => route.source === "/crystal-workshop");
    const experience = getLandingPage("/crystal-workshop", "?tab=experience")!;
    const entrepreneur = getLandingPage("/crystal-workshop", "")!;
    expect(routes).toEqual([
      { source: "/crystal-workshop", has: [{ type: "query", key: "tab", value: "experience" }], destination: `/${experience.file}` },
      { source: "/crystal-workshop", destination: `/${entrepreneur.file}` },
    ]);
    expect(experience.file).not.toBe(entrepreneur.file);
    expect(landingPages.some(page => page.file === "crystal-workshop.html" || page.file.startsWith("crystal-workshop/"))).toBe(false);
  });
});
