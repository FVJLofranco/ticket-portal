import { redirect } from "next/navigation";

// The proxy already sends "/" to /tickets or /login; this is the fallback.
export default function Home() {
  redirect("/login");
}
