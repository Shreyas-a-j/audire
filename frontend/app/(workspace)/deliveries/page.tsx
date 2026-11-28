import Screen from "../../../components/screens/deliveries";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ announcementId?: string }>;
}) {
  const query = await searchParams;
  return <Screen initialId={query.announcementId ?? ""} />;
}
