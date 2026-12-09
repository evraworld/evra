import type { Metadata } from "next";
import Header from "../components/Header";
import Waitlist from "../components/Waitlist";
import Footer from "../components/Footer";

export const metadata: Metadata = {
  title: "Join the waitlist",
  description: "Early access to EVRA: brand deals that can't ghost you, powered by Stellar. Creators and brands join in waves; 50+ are already on the list.",
  alternates: { canonical: "/waitlist" },
};

export default function WaitlistPage() {
  return (
    <main>
      <Header />
      <Waitlist compact />
      <Footer />
    </main>
  );
}
