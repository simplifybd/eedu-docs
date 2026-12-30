"use client";

import { isLocale, localeCookie } from "@/lib/locale";
import { FrameworkProvider } from "fumadocs-core/framework";
import { RootProvider } from "fumadocs-ui/provider/base";
import Image from "next/image";
import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import type { ComponentProps } from "react";

const useCleanPathname = () =>
  usePathname().replace(/^\/(?:bn|en)(?=\/|$)/, "") || "/";

function switchLocale(locale: string) {
  if (!isLocale(locale)) return;
  document.cookie = localeCookie(locale);
  window.location.reload();
}

export function DocsProvider({
  i18n,
  children,
}: Pick<ComponentProps<typeof RootProvider>, "i18n" | "children">) {
  return (
    <FrameworkProvider
      usePathname={useCleanPathname}
      useParams={
        useParams as ComponentProps<typeof FrameworkProvider>["useParams"]
      }
      useRouter={useRouter}
      Link={Link as ComponentProps<typeof FrameworkProvider>["Link"]}
      Image={Image as ComponentProps<typeof FrameworkProvider>["Image"]}
    >
      <RootProvider
        i18n={i18n && { ...i18n, onLocaleChange: switchLocale }}
        search={{
          options: { type: "static", api: "/search/search-index.json" },
        }}
      >
        {children}
      </RootProvider>
    </FrameworkProvider>
  );
}
