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
    {twoFactorRequired && <TwoFactor required />}
    <Profile />
    <Leaderboard />
    <Accounts />
    <Password />
    {!twoFactorRequired && <TwoFactor required={false} />}
    <Passkeys />
    <LinkedAccounts linkProviders={linkProviders} />
    <Sessions />
    <Organizations />
    <Privacy />
    <Danger />
  </>
);

export default Settings;
