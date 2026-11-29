import { notFound } from "next/navigation";
import { PREVIEW_MODE } from "../../lib/preview/config";
import Pilot from "../../components/pilot";
export default function PilotPage() {
  if (PREVIEW_MODE) notFound();
  return <Pilot />;
}
