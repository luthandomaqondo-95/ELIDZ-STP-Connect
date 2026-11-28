import { listAdminUsers } from "@/lib/admin/users-list"
import { requireAdminApi } from "@/lib/authz"
import { NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdminApi({ permission: "users.view" })
    if (!auth.ok) return auth.response

    const { searchParams } = new URL(request.url)
    const role = searchParams.get("role")

    const users = await listAdminUsers(role)

    return NextResponse.json(
      { users },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
          Pragma: "no-cache",
          Expires: "0",
        },
      }
    )
  } catch (error) {
    console.error("Error in users API:", error)
    return NextResponse.json(
      {
        error: "Internal server error",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    )
  }
}
