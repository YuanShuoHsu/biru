import { useTranslations } from "next-intl";

import NumberSpinner from "@/components/NumberSpinner";

interface PrepaidSetSpinnerProps {
  disabled?: boolean;
  max: number;
  onChange: (value: number) => void;
  value: number;
}

const PrepaidSetSpinner = ({
  disabled,
  max,
  onChange,
  value,
}: PrepaidSetSpinnerProps) => {
  const tPrepaid = useTranslations("prepaid");

  const isAtLimit = value >= max;

  return (
    <NumberSpinner
      disabled={disabled}
      error={isAtLimit}
      format={{ maximumFractionDigits: 0 }}
      fullWidth
      helperText={
        isAtLimit ? tPrepaid("plan.maxSetQuantity", { count: max }) : undefined
      }
      label={tPrepaid("plan.setQuantity")}
      max={max}
      min={1}
      onValueChange={(value) => onChange(Math.round(value ?? 0) || 1)}
      size="small"
      value={value}
    />
  );
};

export default PrepaidSetSpinner;
