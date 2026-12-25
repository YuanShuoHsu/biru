import CheckoutSubheader from "@/app/[locale]/(app)/(dashboard)/@subheader/order/[mode]/[organizationSlug]/checkout/page";
import CheckoutPage from "@/app/[locale]/(app)/(dashboard)/order/[mode]/[organizationSlug]/(stepper)/checkout/page";

export const instant = false;

type TabletCheckoutPageProps = React.ComponentProps<typeof CheckoutSubheader> &
  React.ComponentProps<typeof CheckoutPage>;

const TabletCheckoutPage = (props: TabletCheckoutPageProps) => (
  <>
    <CheckoutSubheader {...props} />
    <CheckoutPage {...props} />
  </>
);

export default TabletCheckoutPage;
