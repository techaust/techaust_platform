// P-V8 (07-ZX X4): a planned project reads "Starts", a started one "Started", by the IST day [POR-08].
import { describe, expect, it } from "vitest";
import { todayIst } from "./invoices.ts";
import { startText } from "./m71.ts";
import { dateText } from "./offers.ts";

describe("startText [POR-08, 07-ZX X4]", () => {
  const today = "2026-12-12";
  it("a start after today says Starts", () => {
    expect(startText("2026-12-22", today, dateText)).toBe("Starts 22 Dec 2026");
  });
  it("today and earlier say Started", () => {
    expect(startText("2026-12-12", today, dateText)).toBe("Started 12 Dec 2026");
    expect(startText("2026-01-05", today, dateText)).toBe("Started 05 Jan 2026");
  });
  it("the IST day decides: 20:00 UTC on 11 Dec is 12 Dec in IST", () => {
    const now = Date.UTC(2026, 11, 11, 20, 0);
    expect(todayIst(now)).toBe("2026-12-12");
    expect(startText("2026-12-12", todayIst(now), dateText)).toBe("Started 12 Dec 2026");
  });
});
