export type UserRole = "admin" | "staff" | "student" | "visitor";
export type StaffState = "in_office" | "in_meeting" | "wfh" | "out" | "on_leave";
export type ResourceKind = "room" | "desk_pool";
export type BookingStatus =
  | "pending"
  | "booked"
  | "checked_in"
  | "completed"
  | "cancelled"
  | "no_show";
export type AssetStatus = "available" | "on_loan" | "overdue" | "maintenance" | "retired";
export type LoanStatus = "open" | "returned" | "overdue";
export type ProjectStatus = "draft" | "pending" | "approved" | "rejected";
export type NoticeSeverity = "info" | "warning" | "critical";

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  phone: string | null;
  avatar_url: string | null;
  is_blocked: boolean;
  department: string | null;
  student_number: string | null;
  staff_number: string | null;
  academic_year: number | null;
  created_at: string;
}

export interface Resource {
  id: string;
  name: string;
  slug: string;
  kind: ResourceKind;
  capacity: number;
  location: string | null;
  amenities: string[];
  requires_approval: boolean;
  is_active: boolean;
  sort_order: number;
}

export interface Booking {
  id: string;
  resource_id: string;
  user_id: string;
  starts_at: string;
  ends_at: string;
  purpose: string;
  status: BookingStatus;
  checked_in_at: string | null;
  cancelled_at: string | null;
  cancel_reason: string | null;
  created_by: string;
  created_at: string;
  resource?: Pick<Resource, "name" | "slug" | "kind"> | null;
  booker?: Pick<Profile, "full_name" | "email"> | null;
}

export interface AssetCategory {
  id: string;
  name: string;
}

export interface Asset {
  id: string;
  code: string;
  name: string;
  category_id: string | null;
  photo_url: string | null;
  serial_no: string | null;
  status: AssetStatus;
  condition_note: string | null;
  created_at: string;
  category?: Pick<AssetCategory, "name"> | null;
}

export interface Loan {
  id: string;
  asset_id: string;
  borrower_user_id: string;
  issued_by: string;
  received_by: string | null;
  due_at: string;
  time_out: string;
  time_in: string | null;
  condition_out: string | null;
  condition_in: string | null;
  damage_note: string | null;
  status: LoanStatus;
  asset?: Pick<Asset, "name" | "code"> | null;
  borrower?: Pick<Profile, "full_name"> | null;
}

export interface StaffStatus {
  user_id: string;
  state: StaffState;
  free_until: string | null;
  busy_until: string | null;
  note: string | null;
  updated_at: string;
  profile?: Pick<Profile, "full_name" | "email" | "role"> | null;
}

export interface Visitor {
  id: string;
  full_name: string;
  phone: string | null;
  host_user_id: string | null;
  purpose: string;
  time_in: string;
  time_out: string | null;
  checked_in_by: string | null;
  notified_at: string | null;
  badge_code: string | null;
  host?: Pick<Profile, "full_name"> | null;
}

export interface HubEvent {
  id: string;
  title: string;
  description: string | null;
  starts_at: string;
  ends_at: string;
  venue: string | null;
  poster_url: string | null;
  category: string | null;
  is_published: boolean;
  created_by: string;
  created_at: string;
  rsvp_count?: number;
  my_rsvp?: "going" | "not_going" | null;
}

export interface Notice {
  id: string;
  title: string;
  body: string | null;
  severity: NoticeSeverity;
  starts_at: string;
  expires_at: string | null;
  is_active: boolean;
  created_by: string;
}

export interface ShowcaseProject {
  id: string;
  title: string;
  team_name: string;
  summary: string;
  description: string | null;
  problem_solved: string | null;
  year: number;
  category: string;
  media_url: string | null;
  links: Record<string, string> | null;
  owner_id: string;
  status: ProjectStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  rejection_reason: string | null;
  featured: boolean;
  created_at: string;
  owner?: Pick<Profile, "full_name"> | null;
}

export interface NotificationRow {
  id: string;
  user_id: string;
  kind: string;
  title: string;
  body: string | null;
  link: string | null;
  read_at: string | null;
  created_at: string;
}

export interface AuditEntry {
  id: number;
  actor_id: string | null;
  action: string;
  entity: string;
  entity_id: string | null;
  before: unknown;
  after: unknown;
  created_at: string;
}
