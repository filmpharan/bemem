import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { PosterScannerWorkspace } from "@/components/admin/PosterScannerWorkspace";
import { ClayCard } from "@/components/ui/ClayCard";
import { isAdminAuthorized } from "@/lib/auth";

export const metadata: Metadata = {
  title: "อัปโหลดโปสเตอร์คอนเสิร์ต (AI Scanner) — BEMEM",
  description:
    "อัปโหลดและสแกนโปสเตอร์ตารางทัวร์คอนเสิร์ตด้วย Gemini AI พร้อมระบบตรวจสอบแบบ Split View",
};

async function AdminUploadLoader() {
  await connection();
  const authorized = await isAdminAuthorized();
  return <PosterScannerWorkspace initialUnlocked={authorized} />;
}

export default function AdminUploadPage() {
  return (
    <Suspense
      fallback={
        <ClayCard padding="lg" className="text-center text-sm text-[#647087]">
          กำลังตรวจสอบสิทธิ์แอดมิน...
        </ClayCard>
      }
    >
      <AdminUploadLoader />
    </Suspense>
  );
}
