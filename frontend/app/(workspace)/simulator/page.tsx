import Screen from "../../../components/screens/simulator";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ announcementId?: string }>;
}) {
  const query = await searchParams;
  return <Screen initialId={query.announcementId ?? ""} />;
}
