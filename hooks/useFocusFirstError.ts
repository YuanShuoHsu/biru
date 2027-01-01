import { type RefObject, useEffect } from "react";
import { type Control, type FieldValues, useFormState } from "react-hook-form";

// iOS 對單選鈕等表單元件 focus() 時不會捲動頁面，要自己捲過去
// https://github.com/WebKit/WebKit/blob/main/Source/WebCore/dom/Element.cpp
const focusFirstError = (fields: HTMLElement | null) => {
  const message = fields?.querySelector(".MuiFormHelperText-root.Mui-error");

  message?.scrollIntoView({ behavior: "smooth", block: "center" });
  message
    ?.closest(".MuiFormControl-root")
    ?.querySelector<HTMLElement>(
      '[role="combobox"], [role="spinbutton"], input:not(:disabled), textarea:not(:disabled)',
    )
    ?.focus({ preventScroll: true });
};

// 表單要設 shouldFocusError: false，否則會照欄位註冊的順序對焦，不是畫面上的順序
export const useFocusFirstError = <T extends FieldValues, C, V>(
  control: Control<T, C, V>,
  fieldsRef: RefObject<HTMLElement | null>,
) => {
  const { isSubmitSuccessful, submitCount } = useFormState({ control });

  // https://react-hook-form.com/docs/useform/formstate
  useEffect(() => {
    if (submitCount && !isSubmitSuccessful) focusFirstError(fieldsRef.current);
  }, [fieldsRef, isSubmitSuccessful, submitCount]);
};
