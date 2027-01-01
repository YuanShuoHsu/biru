"use client";

import { type ComponentProps, Suspense } from "react";

import { ACCOUNT_PATHNAMES } from "@/constants/accountPathnames";

import { useSession } from "@/hooks/useSession";

import { Link } from "@/i18n/navigation";

import { getHref } from "@/utils/href";

interface MemberLinkProps extends Omit<ComponentProps<typeof Link>, "href"> {
  href: string;
}

const SessionLink = ({ href, ...props }: MemberLinkProps) => {
  const session = useSession();

  return (
    <Link
      {...props}
      href={session ? href : getHref("/auth/sign-in", { redirectTo: href })}
    />
  );
};

// 未登入時先連到登入頁：直接連到會員頁會讓 Next.js 記住轉址，登入後仍被帶回登入頁
const MemberLink = (props: MemberLinkProps) =>
  ACCOUNT_PATHNAMES.some((pathname) => props.href.startsWith(pathname)) ? (
    <Suspense fallback={<Link {...props} prefetch={false} />}>
      <SessionLink {...props} />
    </Suspense>
  ) : (
    <Link {...props} />
  );

export default MemberLink;
