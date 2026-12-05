/** Expandable selector: an opener button and a pop-up group of options. One open at a time. */
export interface Slot {
  readonly opener: HTMLButtonElement;
  readonly options: HTMLElement;
  readonly buttons: readonly HTMLButtonElement[];
}

export interface SlotOption {
  readonly label: string;
  readonly picture: string;
}

let openSlot: Slot | null = null;

export function closeSlots(returnFocus = false): boolean {
  const current = openSlot;
  if (!current) return false;
  current.opener.setAttribute("aria-expanded", "false");
  current.options.hidden = true;
  openSlot = null;
  if (returnFocus) current.opener.focus();
  return true;
}

export function squareButton(label: string, picture: string): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "wood square";
  button.setAttribute("aria-label", label);
  button.title = label;
  button.innerHTML = picture;
  return button;
}

export function createSlot(
  parent: HTMLElement,
  id: string,
  label: string,
  initial: string,
  choices: readonly SlotOption[],
  commit: (index: number) => void,
  /** Called when the opener opens the options (not when it closes them). */
  onOpen?: () => void,
): Slot {
  const group = document.createElement("div");
  group.className = "slot";
  const opener = squareButton(label, initial);
  opener.setAttribute("aria-expanded", "false");
  opener.setAttribute("aria-controls", id);
  const options = document.createElement("div");
  options.className = "options";
  options.id = id;
  options.hidden = true;
  options.setAttribute("role", "group");
  options.setAttribute("aria-label", label);
  const buttons = choices.map(({ label: name, picture }, index) => {
    const button = squareButton(name, picture);
    button.addEventListener("click", () => {
      commit(index);
      closeSlots(true);
    });
    options.append(button);
    return button;
  });
  const slot: Slot = { opener, options, buttons };
  opener.addEventListener("click", () => {
    const alreadyOpen = openSlot === slot;
    closeSlots();
    if (alreadyOpen) return;
    openSlot = slot;
    opener.setAttribute("aria-expanded", "true");
    options.hidden = false;
    onOpen?.();
    // Focus the option now chosen (the item the button shows), else the first.
    (
      buttons.find((button) => button.getAttribute("aria-pressed") === "true") ?? buttons[0]
    )?.focus();
  });
  group.append(opener, options);
  parent.append(group);
  return slot;
}
