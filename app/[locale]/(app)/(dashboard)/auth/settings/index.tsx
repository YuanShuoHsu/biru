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

const Settings = ({ twoFactorRequired }: { twoFactorRequired: boolean }) => (
  <>
    <Profile />
    <Accounts />
    <Organizations />
    <TwoFactor required={twoFactorRequired} />
    <Passkeys />
    <LinkedAccounts />
    <Password />
    <Sessions />
    <Leaderboard />
    <Privacy />
    <Danger />
  </>
);

export default Settings;
