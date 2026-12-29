import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { OrderStatusTimeline } from "../components/orders/OrderStatusTimeline";
import { resolveOrderTimelineDescription } from "../constants/orders.constants";
import type { OrderStatusHistoryEntry } from "../types/orders";

function makeEntry(
  id: string,
  newStatus: OrderStatusHistoryEntry["newStatus"],
  createdAt: string,
  reason: string | null = null,
  previousStatus: OrderStatusHistoryEntry["previousStatus"] = null,
): OrderStatusHistoryEntry {
  return { id, previousStatus, newStatus, changedBy: null, reason, createdAt };
}

describe("resolveOrderTimelineDescription", () => {
  it("replaces terse or abbreviated reasons with readable descriptions", () => {
    expect(resolveOrderTimelineDescription("DELIVERED", "Done")).toBe(
      "Order successfully delivered",
    );
    expect(resolveOrderTimelineDescription("OUT_FOR_DELIVERY", "OFD")).toBe(
      "Out for delivery",
    );
    expect(resolveOrderTimelineDescription("DELIVERED", "D")).toBe(
      "Order successfully delivered",
    );
    expect(resolveOrderTimelineDescription("PENDING", null)).toBe(
      "Order placed and awaiting confirmation",
    );
  });

  it("preserves meaningful backend reasons", () => {
    expect(
      resolveOrderTimelineDescription(
        "CONFIRMED",
        "Payment captured via Razorpay",
      ),
    ).toBe("Payment captured via Razorpay");
  });
});

describe("OrderStatusTimeline", () => {
  it("marks all six statuses completed when order is DELIVERED", () => {
    const history: OrderStatusHistoryEntry[] = [
      // Deliberately out of chronological order
      makeEntry("h3", "PROCESSING", "2026-12-29T08:00:00Z", "Started packing"),
      makeEntry("h1", "PENDING", "2026-12-29T06:00:00Z", "Order created from cart"),
      makeEntry("h6", "DELIVERED", "2026-12-29T12:00:00Z", "D"),
      makeEntry("h2", "CONFIRMED", "2026-12-29T07:00:00Z", "Payment captured via Razorpay"),
      makeEntry("h5", "OUT_FOR_DELIVERY", "2026-12-29T11:00:00Z", "OFD"),
      makeEntry("h4", "SHIPPED", "2026-12-29T09:00:00Z", "Done"),
    ];

    render(<OrderStatusTimeline currentStatus="DELIVERED" history={history} />);

    // All 6 labels present
    expect(screen.getByText("Pending")).toBeInTheDocument();
    expect(screen.getByText("Confirmed")).toBeInTheDocument();
    expect(screen.getByText("Processing")).toBeInTheDocument();
    expect(screen.getByText("Shipped")).toBeInTheDocument();
    expect(
      screen.getByText("Out for delivery", { selector: "span" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Delivered")).toBeInTheDocument();

    // Terse abbreviations replaced with meaningful descriptions
    expect(screen.getByText("Order successfully delivered")).toBeInTheDocument();
    expect(screen.getByText("Out for delivery", { selector: "p" })).toBeInTheDocument();
    expect(
      screen.getByText("Order handed over to shipping partner"),
    ).toBeInTheDocument();
    expect(screen.queryByText(/^OFD$/)).not.toBeInTheDocument();
    expect(screen.queryByText(/^D$/)).not.toBeInTheDocument();
    expect(screen.queryByText(/^Done$/)).not.toBeInTheDocument();

    // Delivered is marked as Current
    expect(screen.getByText("Current")).toBeInTheDocument();

    // All 6 markers have dark green completed styling
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(6);
    for (const item of items) {
      expect(item.querySelector(".bg-emerald-900")).not.toBeNull();
    }
  });

  it("distinguishes completed, current, and upcoming steps for SHIPPED orders", () => {
    const history: OrderStatusHistoryEntry[] = [
      makeEntry("h1", "PENDING", "2026-12-29T06:00:00Z", "Order created from cart"),
      makeEntry("h2", "CONFIRMED", "2026-12-29T07:00:00Z", "Payment captured via Razorpay"),
      makeEntry("h3", "PROCESSING", "2026-12-29T08:00:00Z", "Order processing started"),
      makeEntry("h4", "SHIPPED", "2026-12-29T09:00:00Z", "Handed to courier"),
    ];

    render(<OrderStatusTimeline currentStatus="SHIPPED" history={history} />);

    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(6);

    // First 4 reached (Pending, Confirmed, Processing, Shipped) -> emerald-900
    for (let i = 0; i < 4; i++) {
      expect(items[i]?.querySelector(".bg-emerald-900")).not.toBeNull();
    }
    // Last 2 upcoming (Out for delivery, Delivered) -> not emerald-900
    for (let i = 4; i < 6; i++) {
      expect(items[i]?.querySelector(".bg-emerald-900")).toBeNull();
    }
    expect(items[3]).toHaveAttribute("aria-current", "step");
  });

  it("handles CANCELLED orders without marking future steps completed", () => {
    const history: OrderStatusHistoryEntry[] = [
      makeEntry("h1", "PENDING", "2026-12-29T06:00:00Z", "Order created from cart"),
      makeEntry("h2", "CONFIRMED", "2026-12-29T07:00:00Z", "Payment captured via Razorpay"),
      makeEntry("h3", "CANCELLED", "2026-12-29T08:00:00Z", "Cancelled by customer"),
    ];

    render(<OrderStatusTimeline currentStatus="CANCELLED" history={history} />);

    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(7); // 6 standard steps + terminal Cancelled step

    expect(items[0]?.querySelector(".bg-emerald-900")).not.toBeNull();
    expect(items[1]?.querySelector(".bg-emerald-900")).not.toBeNull();
    expect(items[2]?.querySelector(".bg-emerald-900")).toBeNull(); // Processing unreached
    expect(items[6]?.querySelector(".bg-rose-700")).not.toBeNull();
    expect(screen.getByText("Cancelled by customer")).toBeInTheDocument();
  });
});
