import { useState } from "react";

import { useMediaQuery } from "@mui/material";

export const useModelRotation = () => {
  const [choice, setChoice] = useState<boolean | null>(null);

  // https://mui.com/material-ui/react-use-media-query/#client-side-only-rendering
  const prefersReducedMotion = useMediaQuery(
    "(prefers-reduced-motion: reduce)",
    { noSsr: true },
  );

  return [choice ?? !prefersReducedMotion, setChoice] as const;
};
