import Accounts from "./Accounts";
import Danger from "./Danger";
import Leaderboard from "./Leaderboard";
import LinkedAccounts from "./LinkedAccounts";
import Organizations from "./Organizations";
import Passkeys from "./Passkeys";
import Password from "./Password";
import Privacy from "./Privacy";
import Profile from "./Profile";
import Sessions from "./Sessions";
import TwoFactor from "./TwoFactor";

import type { LinkProvider } from "@/types/linkProviders";

interface SettingsProps {
  linkProviders: LinkProvider[];
  twoFactorRequired: boolean;
}

const Settings = ({ linkProviders, twoFactorRequired }: SettingsProps) => (
  <>
    <Profile />
    <Accounts />
    <Organizations />
    <TwoFactor required={twoFactorRequired} />
    <Passkeys />
    <LinkedAccounts linkProviders={linkProviders} />
    <Password />
    <Sessions />
    <Leaderboard />
    <Privacy />
    <Danger />
  </>
);

export default Settings;
