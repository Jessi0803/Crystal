import { useEffect, useState, type RefObject } from "react";
import { trpc } from "@/lib/trpc";
import { HomeNoticeDialog } from "./HomeNoticeDialog";

const shownInMemory = new Set<number>();

function claimVersion(version: number) {
  if (shownInMemory.has(version)) return false;
  const key = `lafleur:home-notice:${version}`;
  try {
    if (window.sessionStorage.getItem(key)) return false;
    window.sessionStorage.setItem(key, "1");
  } catch {
    // Some browser privacy settings block access to sessionStorage.
  }
  shownInMemory.add(version);
  return true;
}

export function PublishedHomeNotice({ returnFocus }: { returnFocus: RefObject<HTMLElement | null> }) {
  const { data } = trpc.siteSettings.homeNotice.useQuery(undefined, { staleTime: 0 });
  const [opened, setOpened] = useState<typeof data>();

  useEffect(() => {
    if (data?.slides.length && claimVersion(data.version)) setOpened(data);
  }, [data]);

  if (!opened || !data) return null;
  return (
    <HomeNoticeDialog
      key={opened.version}
      slides={opened.slides}
      returnFocus={returnFocus}
      onClose={() => setOpened(undefined)}
    />
  );
}
