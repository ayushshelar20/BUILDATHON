-- ClassRescue Initial Exact Dataset Seed for Supabase PostgreSQL
-- NOTE: Deshmukh and Joshi qualifications for DSA are intentionally NOT assumed.

INSERT INTO classes (id, name, year, division, department, student_count) VALUES
  ('cls-sy-a', 'SY-A', 'SY', 'A', 'Computer Engineering', 62),
  ('cls-sy-b', 'SY-B', 'SY', 'B', 'Computer Engineering', 60)
ON CONFLICT (id) DO NOTHING;

INSERT INTO subjects (id, code, name, type, required_room_type, required_equipment, department) VALUES
  ('sub-dsa', 'CE201', 'DSA', 'lecture', 'classroom', '["Projector"]'::jsonb, 'Computer Engineering'),
  ('sub-dbms-lab', 'CE202L', 'DBMS Lab', 'lab', 'lab', '["Computers", "DBMS Software"]'::jsonb, 'Computer Engineering'),
  ('sub-maths', 'CE203', 'Maths', 'lecture', 'classroom', '["Whiteboard"]'::jsonb, 'Applied Sciences')
ON CONFLICT (id) DO NOTHING;

INSERT INTO teachers (id, name, honorific, department, email, qualifications, qualifications_verified, qualification_notes, free_windows, unavailable_windows, status) VALUES
  ('tch-patil', 'Patil', 'Sir', 'Computer Engineering', 'patil@classrescue.edu', '["DSA"]'::jsonb, true, 'Verified from assigned timetable (SY-A & SY-B DSA).', '[{"start":"12:00","end":"13:00"}]'::jsonb, '[]'::jsonb, 'available'),
  ('tch-kulkarni', 'Kulkarni', 'Sir', 'Computer Engineering', 'kulkarni@classrescue.edu', '["DBMS Lab"]'::jsonb, true, 'Verified from assigned timetable (SY-A DBMS Lab). Free 12:00-13:00.', '[{"start":"12:00","end":"13:00"}]'::jsonb, '[]'::jsonb, 'available'),
  ('tch-joshi', 'Joshi', 'Sir', 'Applied Sciences', 'joshi@classrescue.edu', '["Maths"]'::jsonb, true, 'Verified for Maths from assigned timetable. Qualification for DSA is NOT specified — verify in Faculty Management before assigning.', '[{"start":"10:00","end":"12:00"}]'::jsonb, '[]'::jsonb, 'available'),
  ('tch-deshmukh', 'Deshmukh', 'Sir', 'Computer Engineering', 'deshmukh@classrescue.edu', '[]'::jsonb, false, 'Subject qualifications not yet specified in dataset. Configure verified qualifications before assigning.', '[{"start":"11:00","end":"13:00"}]'::jsonb, '[]'::jsonb, 'available')
ON CONFLICT (id) DO NOTHING;

INSERT INTO rooms (id, name, type, building, capacity, equipment, computers_total, computers_working, equipment_verified, free_windows, unavailable_windows, status, notes) VALUES
  ('rm-301', '301', 'classroom', 'Academic Block A', 65, '["Projector", "Whiteboard"]'::jsonb, 0, 0, true, '[{"start":"11:00","end":"13:00"}]'::jsonb, '[]'::jsonb, 'available', 'Standard lecture classroom.'),
  ('rm-302', '302', 'classroom', 'Academic Block A', 65, '["Projector", "Whiteboard"]'::jsonb, 0, 0, true, '[{"start":"10:00","end":"11:00"}]'::jsonb, '[]'::jsonb, 'available', 'Standard lecture classroom.'),
  ('rm-303', '303', 'classroom', 'Academic Block A', 65, '["Projector", "Whiteboard"]'::jsonb, 0, 0, true, '[{"start":"10:00","end":"13:00"}]'::jsonb, '[]'::jsonb, 'available', 'Classroom free 10:00-13:00. Not suitable for lab/practical sessions.'),
  ('rm-lab-1', 'Lab 1', 'lab', 'Computing Wing', 0, '[]'::jsonb, 0, 0, false, '[{"start":"12:00","end":"13:00"}]'::jsonb, '[]'::jsonb, 'available', 'Computer laboratory free 12:00-13:00. Installed PCs and software are not yet verified — configure in Room Management before assigning.'),
  ('rm-lab-2', 'Lab 2', 'lab', 'Computing Wing', 0, '["Computers", "DBMS Software"]'::jsonb, 0, 0, true, '[{"start":"10:00","end":"11:00"}, {"start":"12:00","end":"13:00"}]'::jsonb, '[]'::jsonb, 'available', 'Database laboratory assigned to SY-A DBMS Lab at 11:00-12:00. PC count can be configured in Room Management.')
ON CONFLICT (id) DO NOTHING;

-- Replace CURRENT_DATE with the active date if desired
INSERT INTO timetable (id, date, day_of_week, start_time, end_time, class_id, subject_id, teacher_id, room_id, status, is_modified, version) VALUES
  ('tt-1', CURRENT_DATE::text, to_char(CURRENT_DATE, 'FMDay'), '10:00', '11:00', 'cls-sy-a', 'sub-dsa', 'tch-patil', 'rm-301', 'normal', false, 1),
  ('tt-2', CURRENT_DATE::text, to_char(CURRENT_DATE, 'FMDay'), '11:00', '12:00', 'cls-sy-a', 'sub-dbms-lab', 'tch-kulkarni', 'rm-lab-2', 'normal', false, 1),
  ('tt-3', CURRENT_DATE::text, to_char(CURRENT_DATE, 'FMDay'), '11:00', '12:00', 'cls-sy-b', 'sub-dsa', 'tch-patil', 'rm-302', 'normal', false, 1),
  ('tt-4', CURRENT_DATE::text, to_char(CURRENT_DATE, 'FMDay'), '12:00', '13:00', 'cls-sy-b', 'sub-maths', 'tch-joshi', 'rm-302', 'normal', false, 1)
ON CONFLICT (id) DO NOTHING;
