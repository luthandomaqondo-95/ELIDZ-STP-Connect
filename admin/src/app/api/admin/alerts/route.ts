import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdminApi } from "@/lib/authz";
import { notifySuperAdminsOfAdminAction } from "@/lib/admin/super-admin-alerts";
import { NextRequest, NextResponse } from "next/server";
import { createHash } from "crypto";

// Create a unique hash for deduplication
function createAlertHash(title: string, message: string, type: string, targetAudience: string): string {
  const content = `${title}-${message}-${type}-${targetAudience}`;
  return createHash('sha256').update(content).digest('hex').substring(0, 16);
}

// In-memory store for recent alerts (in production, use Redis or database)
const recentAlerts = new Map<string, number>();

const ALERT_LOG_ENTITY = "admin_alert";

// Matches the details written by POST below. The "(type)" part was added later, so it is optional.
// e.g. 'Jane (Admin) performed "Published platform alert". Alert "Water outage" (warning) targeted all (42 recipients).'
const ALERT_LOG_PATTERN =
  /^(.*?) performed "Published platform alert"\. Alert "([\s\S]*)" (?:\((\w+)\) )?targeted (\w+) \((\d+) recipients\)\.?$/;

type SentAlert = {
  id: string;
  title: string;
  message: string | null;
  type: string | null;
  targetAudience: string;
  recipients: number;
  sentBy: string | null;
  sentAt: string;
};

/**
 * Past alerts, newest first. There is no dedicated alerts table: every send writes an audit
 * notification to each Super Admin (related_entity_type = "admin_alert"), so history is rebuilt
 * from those, de-duplicated per send, with the body taken from one recipient notification.
 */
export async function GET(request: NextRequest) {
  const auth = await requireAdminApi({ permission: "content.news.manage" });
  if (!auth.ok) return auth.response;

  const limit = Math.min(Math.max(Number(request.nextUrl.searchParams.get("limit")) || 20, 1), 50);

  try {
    const supabase = createAdminClient();
    const { data: logs, error } = await supabase
      .from("notifications")
      .select("id, message, created_at")
      .eq("related_entity_type", ALERT_LOG_ENTITY)
      .order("created_at", { ascending: false })
      .limit(limit * 10);
    if (error) throw error;

    // One log row is written per Super Admin with the same timestamp and text: keep one per send.
    const seen = new Set<string>();
    const alerts: SentAlert[] = [];
    for (const row of logs ?? []) {
      const key = `${row.created_at}|${row.message}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const match = ALERT_LOG_PATTERN.exec(String(row.message ?? ""));
      if (!match) continue;
      const [, actor, title, type, targetAudience, recipients] = match;
      alerts.push({
        id: row.id as string,
        title,
        message: null,
        type: type ?? null,
        targetAudience,
        recipients: Number(recipients),
        sentBy: actor.replace(/\s*\([^)]*\)$/, "").trim() || null,
        sentAt: row.created_at as string,
      });
      if (alerts.length >= limit) break;
    }

    // Recipient notifications are written just before the audit log, so look slightly earlier.
    await Promise.all(
      alerts.map(async (alert) => {
        const sentAt = new Date(alert.sentAt).getTime();
        const { data } = await supabase
          .from("notifications")
          .select("message, type")
          .eq("title", alert.title)
          .is("related_entity_type", null)
          .gte("created_at", new Date(sentAt - 2 * 60_000).toISOString())
          .lte("created_at", new Date(sentAt + 5_000).toISOString())
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (data) {
          alert.message = (data.message as string) ?? null;
          // Older log rows lack the alert type; fall back to the stored notification type.
          if (!alert.type) alert.type = data.type === "announcement" ? "info" : "alert";
        }
      })
    );

    return NextResponse.json({ alerts });
  } catch (error) {
    console.error("Error loading sent alerts:", error);
    return NextResponse.json({ error: "Failed to load past alerts" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    console.log("Starting alerts API call...");
    const { title, message, type, targetAudience, createdBy } = await request.json();
    const auth = await requireAdminApi({ permission: "content.news.manage" });
    if (!auth.ok) return auth.response;
    const profile = auth.profile;
    const user = { id: auth.userId };
    
    console.log("Received data:", { title, message, type, targetAudience, createdBy });

    if (!title || !message || !type || !targetAudience) {
      console.log("Missing required fields");
      return NextResponse.json(
        { error: "Missing required fields: title, message, type, targetAudience" },
        { status: 400 }
      );
    }

    // Create hash for deduplication
    const alertHash = createAlertHash(title, message, type, targetAudience);
    const now = Date.now();
    
    // Check if this alert was recently processed (within 30 seconds)
    if (recentAlerts.has(alertHash)) {
      const lastSent = recentAlerts.get(alertHash)!;
      if (now - lastSent < 30000) { // 30 seconds
        console.log("Duplicate alert detected via hash, skipping");
        return NextResponse.json({
          success: true,
          message: "Alert already sent recently (duplicate prevention)",
          notificationsCreated: 0,
          duplicate: true
        });
      }
    }

    // Update the timestamp for this alert hash
    recentAlerts.set(alertHash, now);
    
    // Clean old entries (older than 5 minutes)
    for (const [hash, timestamp] of recentAlerts.entries()) {
      if (now - timestamp > 300000) { // 5 minutes
        recentAlerts.delete(hash);
      }
    }

    const supabase = createAdminClient();
    console.log("Supabase client created");

    // Get users based on target audience
    let userIds: string[] = [];
    
    switch (targetAudience) {
      case "all":
        const { data: allUsers, error: allUsersError } = await supabase
          .from("profiles")
          .select("id");
        
        if (allUsersError) throw allUsersError;
        userIds = allUsers.map(user => user.id);
        console.log(`Found ${userIds.length} users for audience: all`);
        break;

      case "tenants":
        const { data: tenants, error: tenantsError } = await supabase
          .from("profiles")
          .select("id")
          .eq("role", "Tenant");
        
        if (tenantsError) throw tenantsError;
        userIds = tenants.map(tenant => tenant.id);
        console.log(`Found ${userIds.length} tenants for audience: tenants`);
        break;

      case "entrepreneurs":
        const { data: entrepreneurs, error: entrepreneursError } = await supabase
          .from("profiles")
          .select("id")
          .eq("role", "Entrepreneur");

        if (entrepreneursError) throw entrepreneursError;
        userIds = entrepreneurs.map((entrepreneur) => entrepreneur.id);
        console.log(`Found ${userIds.length} entrepreneurs for audience: ${targetAudience}`);
        break;

      case "staff":
        const { data: staff, error: staffError } = await supabase
          .from("profiles")
          .select("id")
          .in("role", ["Super Admin", "Admin"]);
        
        if (staffError) throw staffError;
        userIds = staff.map(staff => staff.id);
        console.log(`Found ${userIds.length} staff members for audience: staff`);
        break;

      case "students":
        const { data: students, error: studentsError } = await supabase
          .from("profiles")
          .select("id")
          .eq("role", "Student");
        
        if (studentsError) throw studentsError;
        userIds = students.map(student => student.id);
        console.log(`Found ${userIds.length} students for audience: students`);
        break;

      case "smmes":
        const { data: smmes, error: smmesError } = await supabase
          .from("profiles")
          .select("id")
          .in("role", ["SME", "SMME"]);
        
        if (smmesError) throw smmesError;
        userIds = smmes.map(smme => smme.id);
        console.log(`Found ${userIds.length} smmes for audience: smmes`);
        break;

      default:
        return NextResponse.json(
          { error: "Invalid target audience" },
          { status: 400 }
        );
    }

    if (userIds.length === 0) {
      return NextResponse.json(
        { error: "No users found for the specified target audience" },
        { status: 404 }
      );
    }

    // Create notifications for all target users
    console.log(`Creating ${userIds.length} notifications...`);
    const notifications = userIds.map(userId => ({
      id: crypto.randomUUID(),
      user_id: userId,
      title,
      message,
      type: mapAlertTypeToNotificationType(type),
      // created_by: createdBy, // Commented out since we don't have actual admin user ID
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }));

    console.log("Attempting to insert notifications into database...");

    const { data, error } = await supabase
      .from("notifications")
      .insert(notifications)
      .select();

    if (error) {
      console.error("Error creating notifications:", error);
      console.error("Error details:", JSON.stringify(error, null, 2));
      return NextResponse.json(
        { 
          error: "Failed to create notifications",
          details: error.message,
          code: error.code
        },
        { status: 500 }
      );
    }

    console.log("Successfully inserted notifications:");
    console.log(`Number of notifications created: ${data?.length || 0}`);

    await notifySuperAdminsOfAdminAction({
      action: "Published platform alert",
      actorId: user?.id ?? null,
      actorName: (profile?.name as string | undefined) ?? createdBy ?? null,
      actorRole: (profile?.role as string | undefined) ?? "Admin",
      details: `Alert "${title}" (${type}) targeted ${targetAudience} (${userIds.length} recipients).`,
      relatedEntityType: ALERT_LOG_ENTITY,
      relatedEntityId: null,
    });

    return NextResponse.json({
      success: true,
      message: `Alert sent to ${userIds.length} users`,
      notificationsCreated: userIds.length,
    });

  } catch (error) {
    console.error("Error in send alerts API:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

function mapAlertTypeToNotificationType(alertType: string): string {
  const typeMap: { [key: string]: string } = {
    "info": "announcement",
    "warning": "system_alert", 
    "critical": "system_alert",
    "maintenance": "system_alert"
  };
  
  return typeMap[alertType] || "announcement";
}
