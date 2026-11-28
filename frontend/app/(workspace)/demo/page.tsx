import { Suspense } from "react";
import DemoGuide from "../../../components/screens/demo-guide";
import { PageSkeleton } from "../../../components/ui/primitives";
export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <DemoGuide />
    </Suspense>
  );
}
