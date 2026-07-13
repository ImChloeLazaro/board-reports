import { auth } from "@/lib/auth"
import { redirect } from "next/navigation";
import { SignOut } from "@/components/sign-out";
export default async function Home() {

  const session = await auth()
  console.log("Session:", session);
  if (!session) redirect("/sign-in");

  redirect("/dashboards/yoy");
  // return (
  //   <main className="flex min-h-screen flex-col items-center justify-between p-24">
  //     <div className="bg-gray-100 rounded-lg p-4 text-center mb-6">
  //       <p className="text-black">{ session?.user?.name }</p>
  //       <SignOut />
  //     </div>
  //   </main>
  // );
}
