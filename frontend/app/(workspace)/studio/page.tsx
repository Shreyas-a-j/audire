import Studio from "../../../components/screens/studio";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ classroom?: string }>;
}) {
  const { classroom } = await searchParams;
  return <Studio initialClassroom={classroom} />;
}
