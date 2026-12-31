// https://mui.com/material-ui/getting-started/templates/marketing-page/

"use client";

import { Suspense } from "react";

import FAQ from "./FAQ";
import Hero from "./Hero";
import InstallPrompt from "./InstallPrompt";
import SignatureItems from "./SignatureItems";
import Stores from "./Stores";

import AlternatingSections from "@/components/AlternatingSections";
import Banner from "@/components/Banner";
import Footer from "@/components/Footer";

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
    <AlternatingSections>
      <Hero isComingSoon={isComingSoon} organizations={organizations} />
      {signatureItems.length > 0 && (
        <SignatureItems items={signatureItems} menuHref={menuHref} />
      )}
      {(isStoresFailed || organizations.length > 0) && (
        <Suspense>
          <Stores
            isComingSoon={isComingSoon}
            isFailed={isStoresFailed}
            organizations={organizations}
          />
        </Suspense>
      )}
      <FAQ />
    </AlternatingSections>
    <Footer />
    <InstallPrompt />
  </>
);

export default Home;
