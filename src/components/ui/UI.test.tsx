// @vitest-environment jsdom
import { render, screen } from "@testing-library/preact";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Segmented, Toggle } from "./UI";

describe("Segmented", () => {
  it("marca la opción elegida y avisa al elegir otra", async () => {
    const onChange = vi.fn();
    render(
      <Segmented
        value="light"
        onChange={onChange}
        options={[
          { value: "light", label: "Claro" },
          { value: "dark", label: "Oscuro" },
        ]}
      />,
    );
    expect(screen.getByRole("radio", { name: "Claro" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "Oscuro" })).toHaveAttribute("aria-checked", "false");
    await userEvent.click(screen.getByRole("radio", { name: "Oscuro" }));
    expect(onChange).toHaveBeenCalledWith("dark");
  });
});

describe("Toggle", () => {
  it("es un interruptor que pide el valor contrario", async () => {
    const onChange = vi.fn();
    render(<Toggle checked={false} onChange={onChange} label="Pinyin" />);
    const toggle = screen.getByRole("switch");
    expect(toggle).not.toBeChecked();
    await userEvent.click(toggle);
    expect(onChange).toHaveBeenCalledWith(true);
  });
});
