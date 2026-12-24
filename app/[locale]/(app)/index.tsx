// https://mui.com/material-ui/getting-started/templates/marketing-page/

"use client";

import { Suspense } from "react";

import FAQ from "./FAQ";
import Hero from "./Hero";
import Highlights from "./Highlights";
import InstallPrompt from "./InstallPrompt";
import Stores from "./Stores";

import Banner from "@/components/Banner";
import Footer from "@/components/Footer";

import { Divider } from "@mui/material";

import type { Banner as BannerType } from "@/types/banners";
import type { OrganizationResponse } from "@/types/organizations";

interface HomeProps {
  banners: BannerType[];
  isStoresFailed: boolean;
  organizations: OrganizationResponse[];
}

const Home = ({ banners, isStoresFailed, organizations }: HomeProps) => (
  <>
    <Banner banners={banners} />
    <InstallPrompt />
    <Hero />
    <Divider />
    <Highlights />
    <Divider />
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
