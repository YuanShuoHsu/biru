import { useTranslations } from "next-intl";

import { DialogContentText, Link, Stack } from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
}));

const LineVerificationNotice = () => {
  const tAuth = useTranslations("auth");

  return (
    <StyledStack>
      <DialogContentText>
        {tAuth("lineVerification.description")}
      </DialogContentText>
      <DialogContentText variant="body2">
        {tAuth.rich("lineVerification.privacy", {
          privacy: (chunks) => (
            <Link
              href="/company/privacy"
              rel="noopener"
              target="_blank"
              underline="hover"
            >
              {chunks}
            </Link>
          ),
        })}
      </DialogContentText>
    </StyledStack>
  );
};

export default LineVerificationNotice;
