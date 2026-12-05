import type { Metadata } from "next";
import { AuthFormCard } from "@/components/auth/AuthFormCard";

export const metadata: Metadata = {
  title: "เข้าสู่ระบบ / สมัครสมาชิก — BEMEM",
  description: "เข้าสู่ระบบหรือสมัครสมาชิก BEMEM (bemem.app) แผนที่คอนเสิร์ตทั่วไทย",
};

export default function AuthPage() {
  return <AuthFormCard />;
}
