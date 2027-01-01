import { useEffect, useRef } from "react";

export const useFocusFirstError = <T extends HTMLElement>(
  submitCount: number,
) => {
  const fieldsRef = useRef<T>(null);

  // https://react-hook-form.com/docs/useform/formstate
  useEffect(() => {
    if (!submitCount) return;

    const group = fieldsRef.current?.querySelector(
      ".MuiFormHelperText-root.Mui-error",
    )?.parentElement;

    group?.scrollIntoView({ behavior: "smooth", block: "center" });
    group
      ?.querySelector<HTMLElement>('[role="combobox"], input:not(:disabled)')
      ?.focus({ preventScroll: true });
  }, [submitCount]);

  return fieldsRef;
};
