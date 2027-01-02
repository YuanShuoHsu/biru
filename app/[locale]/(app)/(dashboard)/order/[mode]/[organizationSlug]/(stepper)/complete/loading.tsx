import CardSkeletons from "@/components/CardSkeletons";
import OrderStepper from "@/components/OrderStepper";

const OrderModeOrganizationSlugCompleteLoading = () => (
  <>
    <OrderStepper />
    <CardSkeletons heights={[{ xs: 194, sm: 174 }, 264, 225, 256, 176, 37]} />
  </>
);

export default OrderModeOrganizationSlugCompleteLoading;
