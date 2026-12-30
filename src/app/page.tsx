import { Suspense } from "react";
import GetUidApp from "@/components/GetUidApp";

export default function HomePage() {
  return (
    <Suspense fallback={null}>
      <GetUidApp />
    </Suspense>
  );
}
