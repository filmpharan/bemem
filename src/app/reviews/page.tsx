import type { Metadata } from "next";
import { ReviewsWorkspace } from "@/components/reviews/ReviewsWorkspace";

export const metadata: Metadata = {
  title: "After-Show Reviews (รีวิวหลังเวที) — BEMEM",
  description:
    "รีวิวคอนเสิร์ตหลังเวทีแบบแยก 3 แกน ศิลปิน ร้าน/สถานที่ และผู้จัด เพื่อเช็กฟีลโชว์สดและระบบเสียงก่อนกดบัตร",
};

export default function ReviewsPage() {
  return <ReviewsWorkspace />;
}
