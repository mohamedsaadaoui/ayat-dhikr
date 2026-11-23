import { el } from "@/core/dom";
import { t } from "@/core/i18n";
import { icon, type IconName } from "./icons";

export interface ProgressBar {
  root: HTMLDivElement;
  set: (ratio: number) => void;
}

export function progressBar(className = ""): ProgressBar {
  const fill = el("span");
  const root = el("div", {
    className: `progress ${className}`.trim(),
    attrs: {
      role: "progressbar",
      "aria-valuemin": "0",
      "aria-valuemax": "100",
      "aria-valuenow": "0",
    },
  }, [fill]);
  return {
    root,
    set: (ratio: number) => {
      const percent = Math.round(Math.min(1, Math.max(0, ratio)) * 100);
      fill.style.width = `${percent}%`;
      root.setAttribute("aria-valuenow", String(percent));
    },
  };
}

export function brandMark(): HTMLDivElement {
  return el("div", {
    className: "brand-mark",
    text: "ذ",
    attrs: { "aria-hidden": "true" },
  });
}

export function brandBlock(subtitle: string): HTMLDivElement {
  return el("div", {}, [
    el("p", { className: "brand-title", text: t("app.name") }),
    el("p", { className: "brand-sub", text: subtitle }),
  ]);
}

export function iconButton(
  name: IconName,
  label: string,
  onClick: () => void,
  className = "",
): HTMLButtonElement {
  const button = el("button", {
    className: `btn btn--icon ${className}`.trim(),
    attrs: { type: "button", "aria-label": label, title: label },
    on: { click: onClick },
  }, [icon(name, 18)]);
  return button;
}

export function switchControl(
  checked: boolean,
  onChange: (checked: boolean) => void,
  label: string,
): HTMLLabelElement {
  const input = el("input", {
    attrs: { type: "checkbox", "aria-label": label },
  });
  input.checked = checked;
  input.addEventListener("change", () => onChange(input.checked));
  return el("label", { className: "switch" }, [
    input,
    el("span", { className: "track", attrs: { "aria-hidden": "true" } }),
  ]);
}

export function settingRow(
  label: string,
  hint: string | null,
  control: Node,
): HTMLDivElement {
  return el("div", { className: "setting-row" }, [
    el("div", { className: "grow" }, [
      el("p", { className: "label", text: label }),
      hint ? el("p", { className: "hint", text: hint }) : null,
    ]),
    control,
  ]);
}

export function noteCard(message: string, iconName: IconName = "bell"): HTMLDivElement {
  return el("div", { className: "note-card" }, [
    icon(iconName, 20),
    el("p", { text: message }),
  ]);
}

export function renderBoot(container: HTMLElement, message = t("common.loading")): void {
  container.replaceChildren(
    el("div", { className: "boot", text: message }),
  );
}

export function renderError(container: HTMLElement, message: string): void {
  container.replaceChildren(
    el("div", { className: "boot" }, [
      el("p", { text: message }),
    ]),
  );
}
