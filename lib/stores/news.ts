"use client";

import { useResource } from "@/lib/client/use-resource";
import { getLocale } from "@/lib/i18n";
import type { SourceId } from "@/lib/news/sources";

export interface FeedItem {
  id: string;
  source: SourceId;
  url: string;
  title: string;
  excerpt: string;
  publishedAt: string | null;
  keywords: string[];
  translated: boolean;
  insight: { body: string; lang: string; updatedAt: string } | null;
}
export interface Feed {
  items: FeedItem[];
  failed: SourceId[];
}
export const useFeed = () => useResource<Feed>(`/api/news?lang=${getLocale()}`);
