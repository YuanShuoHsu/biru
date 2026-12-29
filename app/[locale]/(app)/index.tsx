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

import { ORDER_MODE } from "@/constants/orderMode";

import { Divider } from "@mui/material";

import type { Banner as BannerType } from "@/types/banners";
import type { OrganizationResponse } from "@/types/organizations";

import type { SignatureItem } from "@/utils/signatureItems";

interface HomeProps {
  banners: BannerType[];
  isStoresFailed: boolean;
  organizations: OrganizationResponse[];
  signatureItems: SignatureItem[];
}

const Home = ({
  banners,
  isStoresFailed,
  organizations,
  signatureItems,
}: HomeProps) => (
  <>
    <Banner banners={banners} />
    <InstallPrompt />
    <Hero />
    <Divider />
    {signatureItems.length > 0 && (
      <>
        <SignatureItems
          items={signatureItems}
          menuHref={`/order/${ORDER_MODE.Pickup}/${organizations[0].slug}`}
        />
        <Divider />
      </>
    )}
    {(isStoresFailed || organizations.length > 0) && (
      <Suspense>
        <Stores isFailed={isStoresFailed} organizations={organizations} />
        <Divider />
      </Suspense>
    )}
    <FAQ />
    <Divider />
    <Footer />
  </>
);

export default Home;
