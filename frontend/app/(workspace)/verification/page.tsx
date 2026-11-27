import Verification from "../../../components/screens/verification";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const { id } = await searchParams;
  return <Verification initialId={id} />;
}
