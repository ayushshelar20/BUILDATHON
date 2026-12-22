-- ClassRescue Supabase PostgreSQL Schema
-- Run this in your Supabase SQL Editor before running seed.sql

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS teachers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  honorific TEXT NOT NULL DEFAULT 'Sir',
  department TEXT NOT NULL DEFAULT 'Computer Engineering',
  email TEXT,
  qualifications JSONB NOT NULL DEFAULT '[]'::jsonb,
  qualifications_verified BOOLEAN NOT NULL DEFAULT false,
  qualification_notes TEXT,
  free_windows JSONB NOT NULL DEFAULT '[]'::jsonb,
  unavailable_windows JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'partial_leave', 'on_leave')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS rooms (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL CHECK (type IN ('classroom', 'lab')),
  building TEXT NOT NULL DEFAULT 'Academic Block A',
  capacity INTEGER NOT NULL DEFAULT 60,
  equipment JSONB NOT NULL DEFAULT '[]'::jsonb,
  computers_total INTEGER NOT NULL DEFAULT 0,
  computers_working INTEGER NOT NULL DEFAULT 0,
  equipment_verified BOOLEAN NOT NULL DEFAULT false,
  free_windows JSONB NOT NULL DEFAULT '[]'::jsonb,
  unavailable_windows JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'maintenance', 'unavailable')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS classes (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  year TEXT NOT NULL,
  division TEXT NOT NULL,
  department TEXT NOT NULL DEFAULT 'Computer Engineering',
  student_count INTEGER NOT NULL DEFAULT 60,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS subjects (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL CHECK (type IN ('lecture', 'lab')),
  required_room_type TEXT NOT NULL CHECK (required_room_type IN ('classroom', 'lab')),
  required_equipment JSONB NOT NULL DEFAULT '[]'::jsonb,
  department TEXT NOT NULL DEFAULT 'Computer Engineering',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS disruptions (
  id TEXT PRIMARY KEY,
  raw_message TEXT NOT NULL,
  parser_source TEXT NOT NULL DEFAULT 'rule-engine',
  disruption_type TEXT NOT NULL CHECK (disruption_type IN ('faculty_leave', 'room_unavailable', 'lab_equipment_failure', 'other')),
  resource_type TEXT NOT NULL CHECK (resource_type IN ('teacher', 'room')),
  resource_id TEXT,
  resource_name TEXT NOT NULL,
  date TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  reason TEXT,
  status TEXT NOT NULL DEFAULT 'reported' CHECK (status IN ('needs_clarification', 'reported', 'in_recovery', 'resolved', 'no_solution', 'dismissed')),
  affected_count INTEGER NOT NULL DEFAULT 0,
  resolution_summary TEXT,
  reported_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS timetable (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  day_of_week TEXT NOT NULL DEFAULT 'Monday',
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  class_id TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  teacher_id TEXT NOT NULL REFERENCES teachers(id) ON DELETE RESTRICT,
  room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'normal' CHECK (status IN ('normal', 'affected', 'rescheduled', 'completed')),
  original_teacher_id TEXT REFERENCES teachers(id) ON DELETE SET NULL,
  original_room_id TEXT REFERENCES rooms(id) ON DELETE SET NULL,
  original_start_time TEXT,
  original_end_time TEXT,
  last_disruption_id TEXT REFERENCES disruptions(id) ON DELETE SET NULL,
  change_reason TEXT,
  is_modified BOOLEAN NOT NULL DEFAULT false,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS timetable_changes (
  id TEXT PRIMARY KEY,
  disruption_id TEXT NOT NULL REFERENCES disruptions(id) ON DELETE CASCADE,
  timetable_id TEXT NOT NULL REFERENCES timetable(id) ON DELETE CASCADE,
  change_type TEXT NOT NULL CHECK (change_type IN ('teacher_replacement', 'room_replacement', 'slot_reschedule', 'combined')),
  original_teacher_id TEXT NOT NULL REFERENCES teachers(id),
  original_teacher_name TEXT NOT NULL,
  new_teacher_id TEXT NOT NULL REFERENCES teachers(id),
  new_teacher_name TEXT NOT NULL,
  original_room_id TEXT NOT NULL REFERENCES rooms(id),
  original_room_name TEXT NOT NULL,
  new_room_id TEXT NOT NULL REFERENCES rooms(id),
  new_room_name TEXT NOT NULL,
  original_start_time TEXT NOT NULL,
  original_end_time TEXT NOT NULL,
  new_start_time TEXT NOT NULL,
  new_end_time TEXT NOT NULL,
  reason TEXT NOT NULL,
  validation_passed BOOLEAN NOT NULL DEFAULT true,
  validation_details JSONB NOT NULL DEFAULT '[]'::jsonb,
  approved_by TEXT NOT NULL DEFAULT 'Dr. A. Kulkarni (Coordinator)',
  approved_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  disruption_id TEXT REFERENCES disruptions(id) ON DELETE SET NULL,
  timetable_change_id TEXT REFERENCES timetable_changes(id) ON DELETE SET NULL,
  target_class TEXT NOT NULL,
  subject_name TEXT NOT NULL,
  date TEXT NOT NULL,
  time_range TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent')),
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_timetable_date ON timetable(date);
CREATE INDEX IF NOT EXISTS idx_disruptions_date ON disruptions(date);
CREATE INDEX IF NOT EXISTS idx_changes_disruption ON timetable_changes(disruption_id);
CREATE INDEX IF NOT EXISTS idx_notifications_status ON notifications(status);

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  sender TEXT NOT NULL,
  sender_role TEXT NOT NULL DEFAULT '',
  channel TEXT NOT NULL DEFAULT 'WhatsApp Group',
  raw_text TEXT NOT NULL,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  category TEXT NOT NULL CHECK (category IN ('Cancellation', 'Rescheduling', 'Assignment', 'Announcement', 'Attendance', 'Other')),
  priority TEXT NOT NULL CHECK (priority IN ('High', 'Medium', 'Low')),
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'In Review', 'Resolved')),
  confidence INTEGER NOT NULL DEFAULT 90,
  entities JSONB NOT NULL DEFAULT '{}'::jsonb,
  required_action TEXT NOT NULL DEFAULT '',
  ai_summary TEXT NOT NULL DEFAULT '',
  affected_class TEXT
);

CREATE TABLE IF NOT EXISTS attendance (
  id TEXT PRIMARY KEY,
  student_name TEXT NOT NULL,
  roll_no TEXT NOT NULL,
  class_name TEXT NOT NULL,
  subject TEXT NOT NULL,
  date TEXT NOT NULL,
  slot TEXT NOT NULL,
  attended_classes INTEGER NOT NULL,
  total_classes INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'Present' CHECK (status IN ('Present', 'Absent', 'Late', 'Excused'))
);
