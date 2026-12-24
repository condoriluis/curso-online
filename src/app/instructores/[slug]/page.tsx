import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getInstructor } from "@/modules/catalog/queries";
import { CourseCard } from "@/ui/course";
import { Cover } from "@/ui/weave";
import { Paragraphs } from "@/ui/kit";

type Props = { params: Promise<{ slug: string }> };
const load = async (params: Props["params"]) => (await getInstructor((await params).slug)) ?? notFound();

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const i = await load(params);
  return { title: i.user.name, description: i.headline, alternates: { canonical: `/instructores/${i.slug}` } };
}

export default async function InstructorPage({ params }: Props) {
  const i = await load(params);
  return (
    <><Cover tone={2} seed={i.slug}>
      <h1 className="text-4xl sm:text-6xl">{i.user.name}</h1>
      <p className="mt-3 text-xl text-white/90">{i.headline}</p>
      </Cover>
    <div className="wrap py-10 lg:py-14">
      {i.bio && <div className=" max-w-prose text-lg"><Paragraphs text={i.bio} /></div>}
      {i.website && <a className="link mt-4 inline-block" href={i.website} target="_blank" rel="noopener noreferrer nofollow">Sitio web</a>}
      <h2 className="mb-6 mt-14 text-3xl">Cursos</h2>
      {i.user.courses.length ? <div className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">{i.user.courses.map(({ course }) => <CourseCard key={course.id} course={course} />)}</div> : <p className="text-soft">Todavía no tiene cursos publicados.</p>}
    </div></>
  );
}
