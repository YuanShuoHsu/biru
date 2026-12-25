import CartSubheader from "@/app/[locale]/(app)/(dashboard)/@subheader/order/[mode]/[organizationSlug]/cart/page";
import CartPage from "@/app/[locale]/(app)/(dashboard)/order/[mode]/[organizationSlug]/(stepper)/cart/page";

export const instant = false;

type TabletCartPageProps = React.ComponentProps<typeof CartSubheader> &
  React.ComponentProps<typeof CartPage>;

const TabletCartPage = (props: TabletCartPageProps) => (
  <>
    <CartSubheader {...props} />
    <CartPage {...props} />
  </>
);

export default TabletCartPage;
