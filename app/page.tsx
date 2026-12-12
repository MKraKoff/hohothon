import { Workspace } from "@/components/workspace";
import { MODEL_ID } from "@/lib/assistant";

export default function HomePage() {
  return <Workspace model={MODEL_ID} />;
}
