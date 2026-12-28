import LegalPage from "@/components/LegalPage";
import { LEGAL } from "@/data/legal";

export const metadata = { title: LEGAL.about.title + " | The SP Food" };

export default function Page() {
  return <LegalPage page={LEGAL.about} />;
}
