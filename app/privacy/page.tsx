import LegalPage from "@/components/LegalPage";
import { LEGAL } from "@/data/legal";

export const metadata = { title: LEGAL.privacy.title + " | The SP Food" };

export default function Page() {
  return <LegalPage page={LEGAL.privacy} />;
}
