// https://mui.com/about/

"use client";

import Hero from "./Hero";
import JoinUs from "./JoinUs";
import Location from "./Location";
import Team from "./Team";
import Values from "./Values";

import AlternatingSections from "@/components/AlternatingSections";
import Footer from "@/components/Footer";

import type {
  OrganizationResponse,
  OrganizationTeamMember,
} from "@/types/organizations";
import type { StorePhoto } from "@/types/storePhotos";

interface AboutProps {
  organizations: OrganizationResponse[];
  organizationTeams: Record<
    OrganizationResponse["id"],
    OrganizationTeamMember[]
  >;
  storePhotos: StorePhoto[];
}

const About = ({
  organizations,
  organizationTeams,
  storePhotos,
}: AboutProps) => (
  <>
    <AlternatingSections>
      <Hero storePhotos={storePhotos} />
      <Values />
      {Object.values(organizationTeams).some((members) => members.length) && (
        <Team
          organizations={organizations}
          organizationTeams={organizationTeams}
        />
      )}
      {organizations.length > 0 && <Location organizations={organizations} />}
      <JoinUs storePhoto={storePhotos[0]} />
    </AlternatingSections>
    <Footer />
  </>
);

export default About;
