import { describe, expect, it } from "vitest";
import {
  buildReportingTree,
  buildTeamTree,
  wouldCreateTeamCycle,
} from "@/lib/team-hierarchy";

describe("team hierarchy", () => {
  it("detects parent-team cycles", () => {
    const links = [
      { id: "eng", parentTeamId: null },
      { id: "platform", parentTeamId: "eng" },
      { id: "api", parentTeamId: "platform" },
    ];
    expect(wouldCreateTeamCycle("eng", "api", links)).toBe(true);
    expect(wouldCreateTeamCycle("api", "eng", links)).toBe(false);
    expect(wouldCreateTeamCycle("api", "api", links)).toBe(true);
  });

  it("builds a nested team tree", () => {
    const tree = buildTeamTree([
      { id: "api", name: "API", parentTeamId: "platform" },
      { id: "eng", name: "Engineering", parentTeamId: null },
      { id: "platform", name: "Platform", parentTeamId: "eng" },
    ]);
    expect(tree).toHaveLength(1);
    expect(tree[0]?.name).toBe("Engineering");
    expect(tree[0]?.children[0]?.name).toBe("Platform");
    expect(tree[0]?.children[0]?.children[0]?.name).toBe("API");
  });

  it("builds reporting lines from manager links", () => {
    const tree = buildReportingTree([
      { id: "lead", name: "Demo Lead", managerId: "manager" },
      { id: "manager", name: "Demo Manager", managerId: null },
      { id: "dev", name: "Priya Shah", managerId: "lead" },
    ]);
    expect(tree[0]?.name).toBe("Demo Manager");
    expect(tree[0]?.reports[0]?.name).toBe("Demo Lead");
    expect(tree[0]?.reports[0]?.reports[0]?.name).toBe("Priya Shah");
  });
});
