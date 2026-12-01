import { NextResponse } from "next/server";
import { getCurrentUser, refreshMonthlyCredits, totalCredits } from "../../../../lib/auth";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ user: null });
  const fresh = (await refreshMonthlyCredits(user.id)) ?? user;
  return NextResponse.json({
    user: {
      email: fresh.email,
      plan: fresh.plan,
      creditsMonthly: fresh.creditsMonthly,
      creditsPurchased: fresh.creditsPurchased,
      totalCredits: totalCredits(fresh),
    },
  });
}
