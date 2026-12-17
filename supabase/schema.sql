-- Supabase PostgreSQL Schema for สพป.แม่ฮ่องสอน เขต 1 Staffing Dashboard
-- Run this SQL once in your Supabase Project -> SQL Editor

create extension if not exists pgcrypto;

create table if not exists public.report_periods (
  id uuid primary key default gen_random_uuid(),
  buddhist_year integer not null check (buddhist_year >= 2500 and buddhist_year <= 2700),
  month_number integer not null check (month_number >= 1 and month_number <= 12),
  month_label text not null,
  period_note text not null default '',
  source_filename text not null,
  total_schools integer not null default 0,
  total_students integer not null default 0,
  total_classrooms integer not null default 0,
  total_actual_staff integer not null default 0,
  total_j18_calc integer not null default 0,
  total_criteria integer not null default 0,
  net_diff integer not null default 0,
  net_diff_pct numeric(7,2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_report_periods_year_month unique (buddhist_year, month_number)
);

create table if not exists public.school_staffing_records (
  id uuid primary key default gen_random_uuid(),
  period_id uuid not null references public.report_periods(id) on delete cascade,
  seq_no integer not null,
  is_flagged boolean not null default false,
  school_code text not null,
  school_name text not null,
  location_raw text not null default '',
  subdistrict text not null default '',
  district text not null default '',
  province text not null default '',
  school_size text not null default '',
  school_type text not null default '',
  project_name text not null default '',
  special_feature text not null default '',

  students_count integer not null default 0,
  classrooms_count integer not null default 0,

  actual_director integer not null default 0,
  actual_deputy integer not null default 0,
  actual_teacher integer not null default 0,
  actual_total integer not null default 0,

  j18_paid_director integer not null default 0,
  j18_paid_deputy integer not null default 0,
  j18_paid_teacher integer not null default 0,
  j18_paid_total integer not null default 0,

  j18_calc_director integer not null default 0,
  j18_calc_deputy integer not null default 0,
  j18_calc_teacher integer not null default 0,
  j18_calc_total integer not null default 0,

  criteria_director integer not null default 0,
  criteria_deputy integer not null default 0,
  criteria_teacher integer not null default 0,
  criteria_total integer not null default 0,

  diff_director integer not null default 0,
  diff_deputy integer not null default 0,
  diff_teacher integer not null default 0,
  diff_total integer not null default 0,
  diff_teacher_pct numeric(7,2) not null default 0,

  retire_director integer not null default 0,
  retire_deputy integer not null default 0,
  retire_teacher integer not null default 0,
  retire_total integer not null default 0,

  post_retire_director integer not null default 0,
  post_retire_deputy integer not null default 0,
  post_retire_teacher integer not null default 0,
  post_retire_total integer not null default 0,
  post_retire_pct numeric(7,2) not null default 0,

  secondment_out integer not null default 0,
  secondment_in integer not null default 0,
  royal_decree_teacher integer not null default 0,
  contract_teacher integer not null default 0,

  created_at timestamptz not null default now(),
  constraint uq_period_school_code unique (period_id, school_code)
);

create index if not exists idx_school_records_period_id on public.school_staffing_records(period_id);
create index if not exists idx_school_records_district on public.school_staffing_records(district);
create index if not exists idx_school_records_school_code on public.school_staffing_records(school_code);
create index if not exists idx_report_periods_sort on public.report_periods(buddhist_year desc, month_number desc);

alter table public.report_periods enable row level security;
alter table public.school_staffing_records enable row level security;

-- Grant explicit schema & table privileges to service_role (required for sb_secret_ keys)
grant usage on schema public to service_role;
grant select, insert, update, delete on table public.report_periods to service_role;
grant select, insert, update, delete on table public.school_staffing_records to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Keep direct public/anon access locked down (all requests go through Express backend)
drop policy if exists "Allow read report_periods" on public.report_periods;
drop policy if exists "Allow read school_staffing_records" on public.school_staffing_records;
revoke all on table public.report_periods from anon;
revoke all on table public.school_staffing_records from anon;

-- Grade-by-grade & room-by-room student counts from SchoolMIS (ปริมาณงานของสถานศึกษา)
create table if not exists public.school_student_breakdowns (
  id uuid primary key default gen_random_uuid(),
  semester text not null default '2569-2',
  district_code text not null default '58010000',
  district_name text not null default '',
  school_code text not null,
  school_name text not null,
  source_filename text not null default '',

  k0_students integer not null default 0,
  k0_rooms integer not null default 0,
  k1_students integer not null default 0,
  k1_rooms integer not null default 0,
  k2_students integer not null default 0,
  k2_rooms integer not null default 0,

  p1_students integer not null default 0,
  p1_rooms integer not null default 0,
  p2_students integer not null default 0,
  p2_rooms integer not null default 0,
  p3_students integer not null default 0,
  p3_rooms integer not null default 0,
  p4_students integer not null default 0,
  p4_rooms integer not null default 0,
  p5_students integer not null default 0,
  p5_rooms integer not null default 0,
  p6_students integer not null default 0,
  p6_rooms integer not null default 0,

  m1_students integer not null default 0,
  m1_rooms integer not null default 0,
  m2_students integer not null default 0,
  m2_rooms integer not null default 0,
  m3_students integer not null default 0,
  m3_rooms integer not null default 0,
  m4_students integer not null default 0,
  m4_rooms integer not null default 0,
  m5_students integer not null default 0,
  m5_rooms integer not null default 0,
  m6_students integer not null default 0,
  m6_rooms integer not null default 0,

  total_male integer not null default 0,
  total_female integer not null default 0,
  total_students integer not null default 0,
  total_rooms integer not null default 0,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_student_breakdown_semester_school unique (semester, school_code)
);

create index if not exists idx_student_breakdowns_semester on public.school_student_breakdowns(semester);
create index if not exists idx_student_breakdowns_school_code on public.school_student_breakdowns(school_code);

alter table public.school_student_breakdowns enable row level security;

grant select, insert, update, delete on table public.school_student_breakdowns to service_role;
revoke all on table public.school_student_breakdowns from anon;

-- Overall Meeting Workspace State (simulation overrides + table layout preferences per period)
create table if not exists public.overall_meeting_states (
  period_id uuid primary key references public.report_periods(id) on delete cascade,
  sim_overrides jsonb not null default '{}'::jsonb,
  ui_settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.overall_meeting_states enable row level security;
grant select, insert, update, delete on table public.overall_meeting_states to service_role;
revoke all on table public.overall_meeting_states from anon;

-- Activity & Audit Logs stored in Supabase
create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  period_id uuid references public.report_periods(id) on delete set null,
  action_type text not null,
  target_scope text not null default 'overall_meeting',
  school_code text not null default '',
  school_name text not null default '',
  summary text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_activity_logs_created_at on public.activity_logs(created_at desc);
create index if not exists idx_activity_logs_period_id on public.activity_logs(period_id);
create index if not exists idx_activity_logs_action_type on public.activity_logs(action_type);

alter table public.activity_logs enable row level security;
grant select, insert, update, delete on table public.activity_logs to service_role;
revoke all on table public.activity_logs from anon;

-- Workload Report State (replaces browser localStorage with Supabase-only persistence)
create table if not exists public.workload_report_states (
  id text primary key default 'default',
  schools_data jsonb not null default '{}'::jsonb,
  signoff_meta jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.workload_report_states enable row level security;
grant select, insert, update, delete on table public.workload_report_states to service_role;
revoke all on table public.workload_report_states from anon;

-- School & District Office Position Numbers Registry (เลขที่ตำแหน่ง — ปลอดข้อมูลส่วนบุคคล)
create table if not exists public.school_position_numbers (
  id text primary key,
  school_code text not null,
  school_name text not null default '',
  unit_type text not null default 'school',
  direct_pay_no text not null default '',
  position_no text not null,
  category text not null default 'teacher',
  position_title text not null default '',
  academic_rank text not null default '',
  status text not null default 'occupied',
  holder_name text not null default '',
  major_subject text not null default '',
  source_period text not null default '',
  note text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.school_position_numbers add column if not exists unit_type text not null default 'school';
alter table public.school_position_numbers add column if not exists direct_pay_no text not null default '';
alter table public.school_position_numbers add column if not exists academic_rank text not null default '';
alter table public.school_position_numbers add column if not exists source_period text not null default '';

create index if not exists idx_position_numbers_school_code on public.school_position_numbers(school_code);
create index if not exists idx_position_numbers_category on public.school_position_numbers(category);
create index if not exists idx_position_numbers_direct_pay_no on public.school_position_numbers(direct_pay_no);
create index if not exists idx_position_numbers_position_no on public.school_position_numbers(position_no);
create index if not exists idx_position_numbers_unit_type on public.school_position_numbers(unit_type);

alter table public.school_position_numbers enable row level security;
grant select, insert, update, delete on table public.school_position_numbers to service_role;
revoke all on table public.school_position_numbers from anon;

-- Transparent Round-by-Round Meeting Snapshots (บันทึกรอบพิจารณาอัตรากำลังเพื่อตรวจสอบย้อนหลัง)
create table if not exists public.overall_meeting_rounds (
  id uuid primary key default gen_random_uuid(),
  period_id uuid not null references public.report_periods(id) on delete cascade,
  round_no integer not null default 1,
  round_title text not null,
  meeting_date text not null default '',
  summary_note text not null default '',
  sim_overrides jsonb not null default '{}'::jsonb,
  ui_settings jsonb not null default '{}'::jsonb,
  transfers jsonb not null default '[]'::jsonb,
  special_areas jsonb not null default '{}'::jsonb,
  totals_summary jsonb not null default '{}'::jsonb,
  is_locked boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_overall_meeting_rounds_period_id on public.overall_meeting_rounds(period_id, round_no desc);
create index if not exists idx_overall_meeting_rounds_created_at on public.overall_meeting_rounds(created_at desc);

alter table public.overall_meeting_rounds enable row level security;
grant select, insert, update, delete on table public.overall_meeting_rounds to service_role;
revoke all on table public.overall_meeting_rounds from anon;

