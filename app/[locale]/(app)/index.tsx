// https://mui.com/material-ui/getting-started/templates/marketing-page/

"use client";

import { Suspense } from "react";

import FAQ from "./FAQ";
import Hero from "./Hero";
import InstallPrompt from "./InstallPrompt";
import SignatureItems from "./SignatureItems";
import Stores from "./Stores";

import Banner from "@/components/Banner";
import Footer from "@/components/Footer";

import { Divider } from "@mui/material";

import type { Banner as BannerType } from "@/types/banners";
import type { OrganizationResponse } from "@/types/organizations";

import type { SignatureItem } from "@/utils/signatureItems";

interface HomeProps {
  banners: BannerType[];
  isComingSoon: boolean;
  isStoresFailed: boolean;
  menuHref: string;
  organizations: OrganizationResponse[];
  signatureItems: SignatureItem[];
}

const Home = ({
  banners,
  isComingSoon,
  isStoresFailed,
  menuHref,
  organizations,
  signatureItems,
}: HomeProps) => (
  <>
    <Banner banners={banners} />
    <InstallPrompt />
    <Hero isComingSoon={isComingSoon} organizations={organizations} />
    <Divider />
    {signatureItems.length > 0 && (
      <>
        <SignatureItems items={signatureItems} menuHref={menuHref} />
        <Divider />
      </>
    )}
    {(isStoresFailed || organizations.length > 0) && (
      <Suspense>
        <Stores
          isComingSoon={isComingSoon}
          isFailed={isStoresFailed}
          organizations={organizations}
        />
        <Divider />
      </Suspense>
    )}
    <FAQ />
    <Divider />
    <Footer />
  </>
);

export default Home;
