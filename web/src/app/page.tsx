import { getIpoList } from "@/lib/data";
import IpoListClient from "@/components/IpoListClient";

export default async function HomePage() {
  const ipos = await getIpoList();
  return <IpoListClient ipos={ipos} />;
}
