import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LessonPage } from "@/components/academy/lesson-page";
import { lessonIn, lessonSlugs, lessonSummaries } from "@/lib/academy/lessons";
import { pageMeta } from "@/lib/meta";

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => lessonSlugs().map((slug) => ({ slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lesson = lessonIn((await params).slug);
  return lesson ? pageMeta(lesson.fr.title, lesson.fr.summary) : {};
}

export default async function Page({ params }: Props) {
  const lesson = lessonIn((await params).slug);
  if (!lesson) notFound();
  return <LessonPage lesson={lesson} lessons={lessonSummaries()} />;
}
