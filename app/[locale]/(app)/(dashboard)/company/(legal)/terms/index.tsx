// https://mui.com/store/terms/
// https://vercel.com/legal/terms
// https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=J0170012

import { useTranslations } from "next-intl";

import LegalDocument from "../LegalDocument";

const CompanyLegalTerms = () => {
  const tTerms = useTranslations("terms");

  const sections = [
    {
      heading: tTerms("sections.definitions.heading"),
      id: "definitions",
      items: [
        tTerms("sections.definitions.items.us"),
        tTerms("sections.definitions.items.you"),
        tTerms("sections.definitions.items.memberAccount"),
        tTerms("sections.definitions.items.content"),
      ],
      paragraphs: [tTerms("sections.definitions.paragraphs.intro")],
    },
    {
      heading: tTerms("sections.eligibilityAccount.heading"),
      id: "eligibility-account",
      paragraphs: [
        tTerms("sections.eligibilityAccount.paragraphs.capacity"),
        tTerms("sections.eligibilityAccount.paragraphs.accurateInformation"),
        tTerms("sections.eligibilityAccount.paragraphs.suspension"),
      ],
    },
    {
      heading: tTerms("sections.ordersPayments.heading"),
      id: "orders-payments",
      paragraphs: [
        tTerms("sections.ordersPayments.paragraphs.orderingModes"),
        tTerms("sections.ordersPayments.paragraphs.confirmation"),
        tTerms("sections.ordersPayments.paragraphs.pricing"),
        tTerms("sections.ordersPayments.paragraphs.thirdPartyPayment"),
        tTerms("sections.ordersPayments.paragraphs.selfCancellation"),
        tTerms("sections.ordersPayments.paragraphs.refundRules"),
        tTerms("sections.ordersPayments.paragraphs.withdrawalRight"),
      ],
    },
    {
      heading: tTerms("sections.pickupDineIn.heading"),
      id: "pickup-dinein",
      paragraphs: [
        tTerms("sections.pickupDineIn.paragraphs.estimatedTime"),
        tTerms("sections.pickupDineIn.paragraphs.collection"),
        tTerms("sections.pickupDineIn.paragraphs.contactInformation"),
      ],
    },
    {
      heading: tTerms("sections.reservations.heading"),
      id: "reservations",
      items: [
        tTerms("sections.reservations.items.table"),
        tTerms("sections.reservations.items.duration"),
        tTerms("sections.reservations.items.lateArrival"),
        tTerms("sections.reservations.items.changes"),
        tTerms("sections.reservations.items.noShow"),
        tTerms("sections.reservations.items.closure"),
      ],
      paragraphs: [tTerms("sections.reservations.paragraphs.intro")],
    },
    {
      heading: tTerms("sections.promotions.heading"),
      id: "promotions",
      paragraphs: [
        tTerms("sections.promotions.paragraphs.conditions"),
        tTerms("sections.promotions.paragraphs.restrictions"),
        tTerms("sections.promotions.paragraphs.newCustomer"),
        tTerms("sections.promotions.paragraphs.referral"),
        tTerms("sections.promotions.paragraphs.spendCoupon"),
      ],
    },
    {
      heading: tTerms("sections.prepaidVouchers.heading"),
      id: "prepaid-vouchers",
      items: [
        tTerms("sections.prepaidVouchers.items.usage"),
        tTerms("sections.prepaidVouchers.items.validity"),
        tTerms("sections.prepaidVouchers.items.bonus"),
        tTerms("sections.prepaidVouchers.items.ownCup"),
        tTerms("sections.prepaidVouchers.items.guarantee"),
        tTerms("sections.prepaidVouchers.items.refund"),
        tTerms("sections.prepaidVouchers.items.application"),
        tTerms("sections.prepaidVouchers.items.accountDeletion"),
      ],
      paragraphs: [tTerms("sections.prepaidVouchers.paragraphs.intro")],
    },
    {
      heading: tTerms("sections.catTreats.heading"),
      id: "cat-treats",
      paragraphs: [
        tTerms("sections.catTreats.paragraphs.earning"),
        tTerms("sections.catTreats.paragraphs.redemption"),
        tTerms("sections.catTreats.paragraphs.expiry"),
        tTerms("sections.catTreats.paragraphs.reversal"),
      ],
    },
    {
      heading: tTerms("sections.memberTiers.heading"),
      id: "member-tiers",
      items: [
        tTerms("sections.memberTiers.items.starter"),
        tTerms("sections.memberTiers.items.bronze"),
        tTerms("sections.memberTiers.items.silver"),
        tTerms("sections.memberTiers.items.gold"),
        tTerms("sections.memberTiers.items.upgrade"),
        tTerms("sections.memberTiers.items.renewal"),
        tTerms("sections.memberTiers.items.reevaluation"),
        tTerms("sections.memberTiers.items.gifts"),
        tTerms("sections.memberTiers.items.giftValidity"),
        tTerms("sections.memberTiers.items.otherBenefits"),
      ],
      paragraphs: [tTerms("sections.memberTiers.paragraphs.intro")],
    },
    {
      heading: tTerms("sections.orderFeedback.heading"),
      id: "order-feedback",
      paragraphs: [
        tTerms("sections.orderFeedback.paragraphs.submission"),
        tTerms("sections.orderFeedback.paragraphs.visibility"),
        tTerms("sections.orderFeedback.paragraphs.license"),
        tTerms("sections.orderFeedback.paragraphs.prohibitedContent"),
      ],
    },
    {
      heading: tTerms("sections.acceptableUse.heading"),
      id: "acceptable-use",
      items: [
        tTerms("sections.acceptableUse.items.interference"),
        tTerms("sections.acceptableUse.items.impersonation"),
        tTerms("sections.acceptableUse.items.unlawfulConduct"),
        tTerms("sections.acceptableUse.items.unauthorizedAccess"),
      ],
      paragraphs: [tTerms("sections.acceptableUse.paragraphs.intro")],
    },
    {
      heading: tTerms("sections.intellectualProperty.heading"),
      id: "ip",
      paragraphs: [
        tTerms("sections.intellectualProperty.paragraphs.ownership"),
        tTerms("sections.intellectualProperty.paragraphs.license"),
      ],
    },
    {
      heading: tTerms("sections.thirdParty.heading"),
      id: "third-party",
      paragraphs: [tTerms("sections.thirdParty.paragraphs.responsibility")],
    },
    {
      heading: tTerms("sections.disclaimerLiability.heading"),
      id: "disclaimer-liability",
      paragraphs: [
        tTerms("sections.disclaimerLiability.paragraphs.asIs"),
        tTerms("sections.disclaimerLiability.paragraphs.limitation"),
      ],
    },
    {
      heading: tTerms("sections.changesTermination.heading"),
      id: "changes-termination",
      paragraphs: [
        tTerms("sections.changesTermination.paragraphs.updates"),
        tTerms("sections.changesTermination.paragraphs.severability"),
        tTerms("sections.changesTermination.paragraphs.governingLaw"),
      ],
    },
  ];

  return (
    <LegalDocument
      contact={tTerms("contact")}
      intro={tTerms("intro")}
      lastUpdated={tTerms("lastUpdated")}
      sections={sections}
      title={tTerms("title")}
      tocTitle={tTerms("tocTitle")}
    />
  );
};

export default CompanyLegalTerms;
