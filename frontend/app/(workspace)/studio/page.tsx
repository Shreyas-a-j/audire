import Studio from "../../../components/screens/studio";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ classroom?: string; id?: string }>;
}) {
  const { classroom, id } = await searchParams;
  return <Studio initialClassroom={classroom} initialId={id} />;
}
