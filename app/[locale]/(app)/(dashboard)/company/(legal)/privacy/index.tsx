// https://mui.com/legal/privacy/
// https://vercel.com/legal/privacy-policy

import { useTranslations } from "next-intl";

import LegalDocument from "../LegalDocument";

const CompanyLegalPrivacy = () => {
  const tPrivacy = useTranslations("privacy");

  const sections = [
    {
      heading: tPrivacy("sections.controller.heading"),
      id: "controller",
      paragraphs: [tPrivacy("sections.controller.paragraphs.company")],
    },
    {
      heading: tPrivacy("sections.purposes.heading"),
      id: "purposes",
      items: [
        tPrivacy("sections.purposes.items.ordering"),
        tPrivacy("sections.purposes.items.account"),
        tPrivacy("sections.purposes.items.memberBenefits"),
        tPrivacy("sections.purposes.items.newCustomer"),
        tPrivacy("sections.purposes.items.referral"),
        tPrivacy("sections.purposes.items.notifications"),
        tPrivacy("sections.purposes.items.reservation"),
        tPrivacy("sections.purposes.items.marketing"),
        tPrivacy("sections.purposes.items.sharedOrder"),
        tPrivacy("sections.purposes.items.feedback"),
        tPrivacy("sections.purposes.items.leaderboard"),
        tPrivacy("sections.purposes.items.customerNumber"),
        tPrivacy("sections.purposes.items.rewards"),
        tPrivacy("sections.purposes.items.nameReview"),
        tPrivacy("sections.purposes.items.support"),
      ],
      paragraphs: [tPrivacy("sections.purposes.paragraphs.intro")],
    },
    {
      heading: tPrivacy("sections.categories.heading"),
      id: "categories",
      items: [
        tPrivacy("sections.categories.items.account"),
        tPrivacy("sections.categories.items.line"),
        tPrivacy("sections.categories.items.referral"),
        tPrivacy("sections.categories.items.memberBenefits"),
        tPrivacy("sections.categories.items.leaderboard"),
        tPrivacy("sections.categories.items.customerNumber"),
        tPrivacy("sections.categories.items.order"),
        tPrivacy("sections.categories.items.invoice"),
        tPrivacy("sections.categories.items.waitlist"),
        tPrivacy("sections.categories.items.reservation"),
        tPrivacy("sections.categories.items.sharedOrder"),
        tPrivacy("sections.categories.items.feedback"),
        tPrivacy("sections.categories.items.push"),
        tPrivacy("sections.categories.items.connection"),
      ],
      paragraphs: [tPrivacy("sections.categories.paragraphs.intro")],
    },
    {
      heading: tPrivacy("sections.retention.heading"),
      id: "retention",
      items: [
        tPrivacy("sections.retention.items.account"),
        tPrivacy("sections.retention.items.line"),
        tPrivacy("sections.retention.items.referral"),
        tPrivacy("sections.retention.items.accountDeletion"),
        tPrivacy("sections.retention.items.deletedData"),
        tPrivacy("sections.retention.items.memberOrder"),
        tPrivacy("sections.retention.items.waitlist"),
        tPrivacy("sections.retention.items.reservation"),
        tPrivacy("sections.retention.items.guestOrder"),
        tPrivacy("sections.retention.items.sharedOrder"),
        tPrivacy("sections.retention.items.push"),
        tPrivacy("sections.retention.items.leaderboard"),
        tPrivacy("sections.retention.items.customerNumber"),
        tPrivacy("sections.retention.items.session"),
        tPrivacy("sections.retention.items.logs"),
        tPrivacy("sections.retention.items.backup"),
      ],
      paragraphs: [tPrivacy("sections.retention.paragraphs.intro")],
    },
    {
      heading: tPrivacy("sections.region.heading"),
      id: "region",
      paragraphs: [tPrivacy("sections.region.paragraphs.location")],
    },
    {
      heading: tPrivacy("sections.recipients.heading"),
      id: "recipients",
      items: [
        tPrivacy("sections.recipients.items.store"),
        tPrivacy("sections.recipients.items.ecpay"),
        tPrivacy("sections.recipients.items.google"),
        tPrivacy("sections.recipients.items.line"),
        tPrivacy("sections.recipients.items.referral"),
        tPrivacy("sections.recipients.items.supabase"),
        tPrivacy("sections.recipients.items.render"),
        tPrivacy("sections.recipients.items.vercel"),
        tPrivacy("sections.recipients.items.sentry"),
        tPrivacy("sections.recipients.items.email"),
        tPrivacy("sections.recipients.items.push"),
        tPrivacy("sections.recipients.items.public"),
        tPrivacy("sections.recipients.items.authorities"),
      ],
      paragraphs: [tPrivacy("sections.recipients.paragraphs.intro")],
    },
    {
      heading: tPrivacy("sections.rights.heading"),
      id: "rights",
      items: [
        tPrivacy("sections.rights.items.access"),
        tPrivacy("sections.rights.items.copy"),
        tPrivacy("sections.rights.items.deletion"),
        tPrivacy("sections.rights.items.other"),
      ],
      paragraphs: [tPrivacy("sections.rights.paragraphs.intro")],
    },
    {
      heading: tPrivacy("sections.consequences.heading"),
      id: "consequences",
      items: [
        tPrivacy("sections.consequences.items.registration"),
        tPrivacy("sections.consequences.items.line"),
        tPrivacy("sections.consequences.items.order"),
        tPrivacy("sections.consequences.items.waitlist"),
        tPrivacy("sections.consequences.items.reservation"),
        tPrivacy("sections.consequences.items.birthday"),
        tPrivacy("sections.consequences.items.push"),
      ],
      paragraphs: [tPrivacy("sections.consequences.paragraphs.intro")],
    },
    {
      heading: tPrivacy("sections.cookies.heading"),
      id: "cookies",
      items: [
        tPrivacy("sections.cookies.items.signIn"),
        tPrivacy("sections.cookies.items.ordering"),
        tPrivacy("sections.cookies.items.preferences"),
        tPrivacy("sections.cookies.items.admin"),
        tPrivacy("sections.cookies.items.googleMaps"),
        tPrivacy("sections.cookies.items.browserSettings"),
      ],
      paragraphs: [tPrivacy("sections.cookies.paragraphs.intro")],
    },
    {
      heading: tPrivacy("sections.staff.heading"),
      id: "staff",
      items: [
        tPrivacy("sections.staff.items.purposes"),
        tPrivacy("sections.staff.items.basicInformation"),
        tPrivacy("sections.staff.items.attendance"),
        tPrivacy("sections.staff.items.leave"),
        tPrivacy("sections.staff.items.healthHygiene"),
        tPrivacy("sections.staff.items.payroll"),
        tPrivacy("sections.staff.items.protection"),
        tPrivacy("sections.staff.items.retention"),
        tPrivacy("sections.staff.items.recipients"),
        tPrivacy("sections.staff.items.rights"),
        tPrivacy("sections.staff.items.consequences"),
      ],
      paragraphs: [tPrivacy("sections.staff.paragraphs.intro")],
    },
    {
      heading: tPrivacy("sections.updates.heading"),
      id: "updates",
      paragraphs: [tPrivacy("sections.updates.paragraphs.announcement")],
    },
  ];

  return (
    <LegalDocument
      contact={tPrivacy("contact")}
      intro={tPrivacy("intro")}
      lastUpdated={tPrivacy("lastUpdated")}
      sections={sections}
      title={tPrivacy("title")}
      tocTitle={tPrivacy("tocTitle")}
    />
  );
};

export default CompanyLegalPrivacy;
