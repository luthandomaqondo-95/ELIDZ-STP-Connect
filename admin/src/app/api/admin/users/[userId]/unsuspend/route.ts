import { unsuspendProfileById } from "@/lib/admin/profile-suspend"
import { requireManageableTargetApi } from "@/lib/authz"
import { notifySuperAdminsOfAdminAction } from "@/lib/admin/super-admin-alerts"
import { NextRequest, NextResponse } from "next/server"

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    const { userId } = await params

    if (!userId) {
      return NextResponse.json({ error: "User ID is required" }, { status: 400 })
    }

    const auth = await requireManageableTargetApi(userId, "users.edit")
    if (!auth.ok) return auth.response

    const result = await unsuspendProfileById(userId)

    if (!result.ok) {
      const body: Record<string, string> = { error: result.error }
      if (result.details) body.details = result.details
      return NextResponse.json(body, { status: result.status })
    }

    await notifySuperAdminsOfAdminAction({
      action: "Unsuspended user",
      actorId: auth.userId,
      actorName: (auth.profile?.name as string | undefined) ?? null,
      actorRole: auth.role,
      details: `Unsuspended user ID ${userId}.`,
      relatedEntityType: "profile",
      relatedEntityId: userId,
    })

    return NextResponse.json({
      success: true,
      message: "User unsuspended successfully",
      user: result.user,
    })
  } catch (error) {
    console.error("Unexpected error in unsuspend API:", error)
    return NextResponse.json(
      {
        error: "Internal server error",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    )
  }
}
