import { redirect } from "next/navigation";
import { intros } from "@/lib/data";

// There's only one intro so far, so go straight to it.
export default function Home() {
  redirect(`/intro/${intros[0].id}`);
}
