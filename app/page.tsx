import { Chat } from "@/components/chat";
import { MODEL_ID } from "@/lib/assistant";

export default function HomePage() {
  return <Chat model={MODEL_ID} />;
}
