// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeAll, vi } from "vitest";
import { createElement } from "react";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { EditCurrencyDialog } from "../edit-currency-dialog";

const currency = {
  id: "c1",
  symbol: "BTC",
  name: "Bitcoin",
  strategy: "SINGLE_SMA",
  strategyConfig: { period: 200 },
  longLeverage: 2,
  shortLeverage: 1,
  marginAllocation: 50,
  isActive: true,
};

type DialogCurrency = typeof currency | null;

function dialog(current: DialogCurrency, open: boolean) {
  return createElement(EditCurrencyDialog, {
    currency: current,
    open,
    onOpenChange: () => {},
    onSave: () => {},
  });
}

function nameInput() {
  return screen.getByLabelText("Name") as HTMLInputElement;
}

describe("EditCurrencyDialog", () => {
  beforeAll(() => {
    // jsdom lacks ResizeObserver, which Radix primitives use for sizing.
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      }
    );
  });

  afterEach(cleanup);

  it("populates the form from the selected currency", () => {
    render(dialog(currency, true));
    expect(nameInput().value).toBe("Bitcoin");
  });

  it("discards an unsaved draft when the same currency is reopened after being cleared", () => {
    const { rerender } = render(dialog(currency, true));
    fireEvent.change(nameInput(), { target: { value: "Draft name" } });
    expect(nameInput().value).toBe("Draft name");

    rerender(dialog(null, false));
    rerender(dialog(currency, true));

    expect(nameInput().value).toBe("Bitcoin");
  });
});
