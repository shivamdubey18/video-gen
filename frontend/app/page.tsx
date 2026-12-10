import { redirect } from "next/navigation";
import { getToken } from "@/lib/api/auth";

export default async function Home() {
  redirect((await getToken()) ? "/dashboard" : "/login");
}
