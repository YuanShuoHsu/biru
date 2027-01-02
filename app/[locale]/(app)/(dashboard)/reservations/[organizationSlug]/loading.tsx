import CenteredCardSkeletons from "@/components/CenteredCardSkeletons";

const ReservationsLoading = () => (
  <CenteredCardSkeletons
    heights={[
      { xs: 635, sm: 543 },
      { xs: 300, sm: 240 },
    ]}
  />
);

export default ReservationsLoading;
