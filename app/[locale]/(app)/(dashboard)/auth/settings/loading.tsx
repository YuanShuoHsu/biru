import CardSkeletons from "@/components/CardSkeletons";

const AuthSettingsLoading = () => (
  <CardSkeletons
    heights={[
      { xs: 248, sm: 170 },
      { xs: 205, sm: 166 },
      192,
      141,
      { xs: 225, sm: 166 },
      141,
      192,
      { xs: 224, sm: 192 },
      { xs: 248, sm: 190 },
      { xs: 225, sm: 166 },
    ]}
  />
);

export default AuthSettingsLoading;
