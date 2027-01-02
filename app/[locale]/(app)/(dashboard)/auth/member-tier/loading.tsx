import CardSkeletons from "@/components/CardSkeletons";

const AuthMemberTierLoading = () => (
  <CardSkeletons
    heights={[307, 110, { xs: 435, sm: 395 }, { xs: 469, sm: 409 }]}
  />
);

export default AuthMemberTierLoading;
