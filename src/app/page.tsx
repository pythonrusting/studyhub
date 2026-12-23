import { getSessionUser } from "@/lib/auth";
import { StudyHubApp } from "@/components/StudyHubApp";

export const dynamic = "force-dynamic";

export default async function Home() {
  const user = await getSessionUser();
  return <StudyHubApp initialUser={user} />;
}
