"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useTransition,
} from "react";

interface UnsavedEntries {
  /** Adds a form that is up, and gives the means to take it away. */
  add: (isChanged: () => boolean) => () => void;
  /** Whether any form that is up has something on it that would be lost. */
  any: () => boolean;
  /** Notes that a form is being sent, until this settles and any page it leads to is up. */
  holdFor: (save: Promise<void>) => void;
}

const UnsavedContext = createContext<UnsavedEntries | null>(null);

/** Whether a form is being sent. Apart from the rest, so that forms ignore each other's. */
const SavingContext = createContext(false);

/** Knows the forms on the page, around the top bar that asks about them and the page. */
export function UnsavedEntriesProvider({ children }: { children: React.ReactNode }) {
  const forms = useRef(new Set<() => boolean>());
  // Here rather than in the form, which may be left before its answer comes.
  const [saving, startSaving] = useTransition();

  const add = useCallback((isChanged: () => boolean) => {
    const { current } = forms;
    current.add(isChanged);
    return () => void current.delete(isChanged);
  }, []);
  const any = useCallback(() => [...forms.current].some((isChanged) => isChanged()), []);
  const holdFor = useCallback((save: Promise<void>) => startSaving(() => save), [startSaving]);
  const unsaved = useMemo(() => ({ add, any, holdFor }), [add, any, holdFor]);

  return (
    <UnsavedContext value={unsaved}>
      <SavingContext value={saving}>{children}</SavingContext>
    </UnsavedContext>
  );
}

function useUnsaved(): UnsavedEntries {
  const unsaved = useContext(UnsavedContext);
  if (!unsaved) {
    throw new Error("There is no UnsavedEntriesProvider around this.");
  }
  return unsaved;
}

/** Tells whether anything on the page is unsaved, at the moment it is asked. */
export function useAnyUnsaved(): () => boolean {
  return useUnsaved().any;
}

/** Whether a form is being sent, until it is refused or the page it leads to is up. */
export function useAnySaving(): boolean {
  return useContext(SavingContext);
}

/** Gives the means to hold the menu while a form is being sent. */
export function useHoldForSave(): (save: Promise<void>) => void {
  return useUnsaved().holdFor;
}

/**
 * Reports a form as unsaved while its fields are not as they were when it opened. They
 * are compared only when that is asked, because choosing a customer, or adding a line,
 * is a press of a button that a form hears nothing of. Gives the means to say that what is on it
 * has been saved.
 */
export function useReportUnsaved(form: React.RefObject<HTMLFormElement | null>): () => void {
  const { add } = useUnsaved();
  const kept = useRef("");

  useEffect(() => {
    kept.current = entriesOf(form.current);
    return add(() => !isPutAway(form.current) && entriesOf(form.current) !== kept.current);
  }, [add, form]);

  return () => {
    kept.current = entriesOf(form.current);
  };
}

/** Whether a form is in a box that was closed, which starts afresh when next opened. */
function isPutAway(form: HTMLFormElement | null): boolean {
  const box = form?.closest("dialog");
  return Boolean(box && !box.open);
}

/** Everything entered on a form, as one text to compare. */
function entriesOf(form: HTMLFormElement | null): string {
  const entries = [...(form?.elements ?? [])].map((field) => {
    if (field instanceof HTMLInputElement && field.type === "checkbox") return field.checked;
    // What was chosen says more than its name, which others may have too.
    if (field instanceof HTMLInputElement && field.dataset.chosen) return field.dataset.chosen;
    return field instanceof HTMLInputElement ||
      field instanceof HTMLSelectElement ||
      field instanceof HTMLTextAreaElement
      ? field.value
      : null;
  });
  return JSON.stringify(entries);
}
