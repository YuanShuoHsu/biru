// https://swr.vercel.app/docs/mutation
// https://swr.vercel.app/docs/error-handling
// https://github.com/vercel/swr/discussions/939
// https://github.com/vercel/swr/blob/main/examples/basic-typescript/libs/fetch.ts
// https://nextjs.org/docs/app/getting-started/error-handling#server-components

import { unstable_rethrow } from "next/navigation";

import { networkErrorMessages } from "@/constants/errors";

import type { Locale } from "@/i18n/routing";

interface ErrorInfo {
  message: string;
  accessToken?: string;
  code?: string;
  documentation_url?: string;
  id?: string;
  orderId?: string;
}

export interface FetchError extends Error {
  info?: ErrorInfo;
  status?: number;
}

const BASE_URL = process.env.NEXT_PUBLIC_NEST_URL;

const resolveUrl = (input: RequestInfo) => {
  const url = String(input);
  const isAbsolute = /^https?:\/\//i.test(url);
  if (isAbsolute) return url;

  return `${BASE_URL}${url}`;
};

// 伺服器端與主動取消的請求要維持原本的錯誤
const fetchOrNetworkError = async (
  input: string,
  init?: RequestInit,
): Promise<Response> => {
  try {
    return await fetch(input, init);
  } catch (error) {
    if (typeof window === "undefined" || init?.signal?.aborted) throw error;

    throw new Error(
      networkErrorMessages[document.documentElement.lang as Locale],
      { cause: error },
    );
  }
};

export const fetcher = async <T = unknown>(
  input: RequestInfo,
  init?: RequestInit,
): Promise<T> => {
  const url = resolveUrl(input);

  const headers = new Headers(init?.headers);
  if (typeof document !== "undefined" && !headers.has("Accept-Language"))
    headers.set("Accept-Language", document.documentElement.lang);

  const isBrowser = typeof window !== "undefined";
  const res = await fetchOrNetworkError(url, {
    ...(isBrowser && { credentials: "include" }),
    ...init,
    headers,
  });

  const contentType = res.headers.get("content-type") || "";

  let data;
  if (contentType.includes("application/json")) {
    try {
      data = await res.json();
    } catch {
      data = { message: "Failed to parse JSON response." };
    }
  } else {
    const text = await res.text();
    data = res.ok && !text ? null : { message: text };
  }

  if (!res.ok) {
    const error: FetchError = new Error(
      data.message || "An error occurred while fetching the data.",
    );

    error.info = data;
    error.status = res.status;
    throw error;
  }

  return data;
};

export type FetchResult<T> =
  | { data: T; error?: undefined }
  | { data?: undefined; error: FetchError };

export const settle = async <T>(
  promise: Promise<T>,
): Promise<FetchResult<T>> => {
  try {
    return { data: await promise };
  } catch (error) {
    unstable_rethrow(error);

    const fetchError = error as FetchError;
    if (fetchError.status !== 403 && fetchError.status !== 404)
      console.error(fetchError);

    return { error: fetchError };
  }
};

export const sendRequest =
  <TRes = unknown, TReq = void>(init?: RequestInit) =>
  async (url: string, { arg }: { arg?: TReq } = {}): Promise<TRes> =>
    fetcher<TRes>(url, {
      ...(arg !== undefined && { body: JSON.stringify(arg) }),
      method: "POST",
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...init?.headers,
      },
    });
