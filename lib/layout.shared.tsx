import type { BaseLayoutProps } from "fumadocs-ui/layouts/shared";
import Image from "next/image";
import { appName, gitConfig } from "./shared";

export function baseOptions(lang: string): BaseLayoutProps {
  return {
    nav: {
      url: `/${lang}/docs`,
      title: (
        <div className="flex items-center gap-2.5">
          <Image
            src="/images/icon.webp"
            alt="eEdu.bd logo"
            width={36}
            height={36}
            className="h-7 w-auto object-contain"
          />
          <span>{appName}</span>
        </div>
      ),
    },
    githubUrl: `https://github.com/${gitConfig.user}/${gitConfig.repo}`,
  };
}
