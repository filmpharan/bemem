import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowLeft, UserX } from "lucide-react";
import { UserProfileView } from "@/components/profile/UserProfileView";
import { ClayCard } from "@/components/ui/ClayCard";
import { getCurrentUser } from "@/lib/auth";
import { getPublicUserProfile } from "@/lib/profile-query";

interface UserProfilePageProps {
  params: Promise<{ username: string }>;
}

async function UserProfileLoader({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  await connection();
  const { username } = await params;

  const [profileData, currentUser] = await Promise.all([
    getPublicUserProfile(username),
    getCurrentUser(),
  ]);

  if (!profileData) {
    return (
      <div className="mx-auto max-w-lg py-10">
        <ClayCard padding="lg" className="text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-[#F4F6FA]">
            <UserX className="h-7 w-7 text-[#7A8396]" />
          </div>
          <h1 className="mt-4 text-2xl font-bold text-[#1B2232]">
            ไม่พบโปรไฟล์ผู้ใช้นี้
          </h1>
          <p className="mt-1.5 text-sm text-[#647087]">
            ไม่พบบัญชีชื่อ{" "}
            <span className="font-semibold text-[#1B2232]">@{username}</span>{" "}
            ในระบบ BEMEM
          </p>
          <div className="mt-6">
            <Link
              href="/"
              className="clay-button-lime inline-flex px-5 py-2.5 text-sm"
            >
              <ArrowLeft className="h-4 w-4" />
              กลับสู่แผนที่คอนเสิร์ต
            </Link>
          </div>
        </ClayCard>
      </div>
    );
  }

  const isOwner =
    Boolean(currentUser) &&
    currentUser!.username.toLowerCase() ===
      profileData.profile.username.toLowerCase();

  return <UserProfileView initialData={profileData} isOwner={isOwner} />;
}

export default function UserProfilePage({ params }: UserProfilePageProps) {
  return (
    <Suspense
      fallback={
        <ClayCard padding="lg" className="text-center text-sm text-[#647087]">
          กำลังโหลด Concert Pass Wall...
        </ClayCard>
      }
    >
      <UserProfileLoader params={params} />
    </Suspense>
  );
}
