import VoucherTabs from "@/components/VoucherTabs";

const AuthCouponsMineLayout = ({ children }: { children: React.ReactNode }) => (
  <>
    <VoucherTabs />
    {children}
  </>
);

export default AuthCouponsMineLayout;
