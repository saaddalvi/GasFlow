"use client";

import { useEffect, useRef } from "react";

// What the menus of the top bar have in common.

export function Chevron() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="size-4 shrink-0 fill-none stroke-current"
    >
      <path d="m6 9 6 6 6-6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * For a `<details>` menu: closes it on Escape or a click elsewhere, and gives the
 * means to close it when one of its links is chosen.
 */
export function useMenu() {
  const ref = useRef<HTMLDetailsElement>(null);

  function close() {
    const menu = ref.current;
    // What has the focus is about to be hidden, which would lose the keyboard's place.
    if (menu?.open && menu.contains(document.activeElement)) {
      menu.querySelector("summary")?.focus();
    }
    menu?.removeAttribute("open");
  }

  /** A click on anything else in the menu, such as a heading, leaves it open. */
  function closeOnLink({ target }: React.MouseEvent) {
    if ((target as Element).closest("a")) close();
  }

  useEffect(() => {
    function closeOnOutsideClick(event: PointerEvent) {
      if (!ref.current?.contains(event.target as Node)) close();
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") close();
    }
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  return { ref, close, closeOnLink };
}
