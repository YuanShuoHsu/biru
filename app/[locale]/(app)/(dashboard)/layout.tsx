import { DashboardStack, HeaderStack, SlotBox } from "./styled";

interface DashboardLayoutProps extends LayoutProps<"/[locale]"> {
  breadcrumb: React.ReactNode;
  subheader: React.ReactNode;
  toolbar: React.ReactNode;
}

const DashboardLayout = ({
  breadcrumb,
  children,
  subheader,
  toolbar,
}: DashboardLayoutProps) => (
  <DashboardStack>
    <HeaderStack direction="row">
      <SlotBox>{breadcrumb}</SlotBox>
      {toolbar}
    </HeaderStack>
    <SlotBox>{subheader}</SlotBox>
    {children}
  </DashboardStack>
);

export default DashboardLayout;
