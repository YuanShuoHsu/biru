// https://mui.com/material-ui/react-checkbox/#formgroup
// https://v7.mui.com/joy-ui/react-radio-button/#RadioPositionEnd.tsx

"use client";

import { Fragment, useId, type ChangeEvent } from "react";

import CompactOption, { CompactOptionsStack } from "@/components/CompactOption";
import SectionFormLabel from "@/components/SectionFormLabel";

import {
  Checkbox,
  Chip,
  Divider,
  FormControl,
  FormControlLabel,
  FormGroup,
  FormHelperText,
  Paper,
  Stack,
  Typography,
  chipClasses,
  type FormHelperTextProps,
} from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledFormControl = styled(FormControl)(({ theme }) => ({
  gap: theme.spacing(2),
}));

const OptionsPaper = styled(Paper)(({ theme }) => ({
  backgroundColor: `var(--Input-background, ${theme.vars.palette.background.default})`,
}));

const StyledFormControlLabel = styled(FormControlLabel)(({ theme }) => ({
  margin: 0,
  padding: theme.spacing(1, 2),
  flexDirection: "row-reverse",
  justifyContent: "space-between",
}));

const LabelTypography = styled(Typography)({
  overflowWrap: "anywhere",
});

// https://mui.com/material-ui/react-chip/#multiline-chip
const ReasonChip = styled(Chip)({
  height: "auto",

  [`& .${chipClasses.label}`]: {
    display: "block",
    whiteSpace: "normal",
  },
});

const OptionTextStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  flexWrap: "wrap",
  gap: theme.spacing(0.5, 2),
}));

const OptionLabelStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(2),
}));

interface ListCheckboxGroupOption {
  children?: React.ReactNode;
  disabled?: boolean;
  disabledReason?: string;
  icon?: React.ReactNode;
  label: string;
  secondary?: string;
  value: string;
}

interface ListCheckboxGroupProps {
  // 選項排成並排的小按鈕，不顯示 icon 和 children
  compact?: boolean;
  error?: FormHelperTextProps["error"];
  helperText?: FormHelperTextProps["children"];
  label: string;
  onChange: (event: ChangeEvent<HTMLInputElement>, value: string[]) => void;
  options: ListCheckboxGroupOption[];
  required?: boolean;
  value: string[];
}

const ListCheckboxGroup = ({
  compact = false,
  error,
  helperText,
  label,
  onChange,
  options,
  required,
  value,
}: ListCheckboxGroupProps) => {
  const id = useId();
  const labelId = `${id}-label`;
  const helperTextId = `${id}-helper-text`;

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const { name, checked } = event.target;

    onChange(
      event,
      checked
        ? [...value, name]
        : value.filter((selected) => selected !== name),
    );
  };

  const groupProps = {
    "aria-describedby": helperText ? helperTextId : undefined,
    "aria-labelledby": labelId,
    role: "group",
  };

  const renderCheckbox = (optionValue: string) => (
    <Checkbox
      checked={value.includes(optionValue)}
      disableRipple={compact}
      name={optionValue}
      onChange={handleChange}
      size="small"
    />
  );

  return (
    <StyledFormControl
      error={error}
      fullWidth
      required={required}
      variant="standard"
    >
      <SectionFormLabel focused={false} id={labelId}>
        {label}
      </SectionFormLabel>
      {compact ? (
        <CompactOptionsStack {...groupProps}>
          {options.map(({ value: optionValue, ...option }) => (
            <CompactOption
              control={renderCheckbox(optionValue)}
              disabled={option.disabled}
              disabledReason={option.disabledReason}
              key={optionValue}
              label={option.label}
              secondary={option.secondary}
            />
          ))}
        </CompactOptionsStack>
      ) : (
        <OptionsPaper variant="outlined">
          <FormGroup {...groupProps}>
            {options.map(
              (
                {
                  children,
                  disabled,
                  disabledReason,
                  icon,
                  label,
                  secondary,
                  value: optionValue,
                },
                index,
              ) => (
                <Fragment key={optionValue}>
                  {index !== 0 && <Divider />}
                  <StyledFormControlLabel
                    control={renderCheckbox(optionValue)}
                    disabled={disabled}
                    label={
                      <OptionLabelStack direction="row">
                        {icon}
                        <OptionTextStack direction="row">
                          <Stack>
                            <LabelTypography variant="body2">
                              {label}
                            </LabelTypography>
                            {secondary && (
                              <Typography
                                color="textSecondary"
                                variant="caption"
                              >
                                {secondary}
                              </Typography>
                            )}
                          </Stack>
                          {disabledReason && (
                            <ReasonChip label={disabledReason} size="small" />
                          )}
                        </OptionTextStack>
                      </OptionLabelStack>
                    }
                  />
                  {children}
                </Fragment>
              ),
            )}
          </FormGroup>
        </OptionsPaper>
      )}
      {helperText && (
        <FormHelperText id={helperTextId}>{helperText}</FormHelperText>
      )}
    </StyledFormControl>
  );
};

export default ListCheckboxGroup;
