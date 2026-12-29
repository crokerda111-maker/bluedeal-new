import HomeFeed from "../_components/HomeFeed";
import { homeView } from "../../lib/homeFeed";

export const dynamic = "force-dynamic";

export default async function CommunityHomePage() {
  return <HomeFeed {...await homeView()} mode="community"/>;
}
