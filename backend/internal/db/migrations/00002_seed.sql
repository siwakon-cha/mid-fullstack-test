-- +goose Up
-- pgcrypto for use bcrypt hash in SQL
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- บัญชี demo (เขียนไว้ใน README): cost 10 เท่ากับที่ Go ใช้ตอนสมัครสมาชิก
INSERT INTO users (first_name, last_name, email, password_hash, role) VALUES
  ('Admin', 'System', 'admin@example.com', crypt('Admin@1234', gen_salt('bf', 10)), 'admin'),
  ('Demo',  'User',   'user@example.com',  crypt('User@1234',  gen_salt('bf', 10)), 'user');

-- 20 events: เวลาคิดจาก "วันนี้" ตอนที่ migration รัน event จึงอยู่ในอนาคตเสมอ
-- day_offset = อีกกี่วัน, start_hour = เริ่มกี่โมง (เวลาไทย)
INSERT INTO events (name, description, location, starts_at, ends_at, total_seats, available_seats)
SELECT
  v.name, v.description, v.location,
  s.starts_at, s.starts_at + v.duration,
  v.total_seats, v.total_seats
FROM (VALUES
  ('Bangkok Jazz Night',            'คืนแห่งดนตรีแจ๊สริมแม่น้ำเจ้าพระยา',          'Asiatique, Bangkok',             3, 19, interval '3 hours',  200),
  ('Thailand Tech Conference 2027', 'งานสัมมนาเทคโนโลยีและ AI ประจำปี',             'QSNCC, Bangkok',                 10,  9, interval '8 hours',  500),
  ('Chiang Mai Craft Beer Fest',    'เทศกาลคราฟต์เบียร์จากโรงเบียร์ทั่วประเทศ',        'Nimman, Chiang Mai',             14, 16, interval '6 hours',  300),
  ('Phuket Beach Run 10K',          'งานวิ่งริมหาดยามเช้า',                          'Patong Beach, Phuket',           20,  5, interval '4 hours', 1000),
  ('Indie Acoustic Session',        'โชว์อะคูสติกแบบใกล้ชิด ที่นั่งจำกัด',              'Studio 9, Bangkok',               5, 20, interval '2 hours',    4),
  ('Startup Pitch Day',             'สตาร์ทอัพ 20 ทีมขึ้นพิตช์ต่อหน้านักลงทุน',          'True Digital Park, Bangkok',      7, 13, interval '5 hours',  150),
  ('Thai Street Food Workshop',     'เวิร์กช็อปทำอาหารสตรีทฟู้ดกับเชฟ',                 'Silom Cooking School, Bangkok',   9, 10, interval '3 hours',   20),
  ('Symphony Under the Stars',      'วงออร์เคสตราบรรเลงกลางแจ้ง',                    'Lumpini Park, Bangkok',          12, 18, interval '3 hours',  800),
  ('Go & Cloud Native Meetup',      'มีตอัปสาย backend: Go, Kubernetes, Postgres',   'Glowfish Sathorn, Bangkok',       4, 18, interval '3 hours',   80),
  ('Khon Kaen Rock Festival',       'เทศกาลดนตรีร็อกภาคอีสาน',                       'Khon Kaen Hall',                 25, 15, interval '8 hours', 1500),
  ('Photography Walk: Old Town',    'เดินถ่ายภาพย่านเมืองเก่า',                       'Yaowarat, Bangkok',               6,  8, interval '4 hours',   25),
  ('Yoga by the River',             'โยคะยามเช้าริมแม่น้ำ',                           'Riverside Park, Bangkok',         2,  6, interval '2 hours',   40),
  ('Design Systems Summit',         'สัมมนา UX/UI และ design system',                'Bangkok Art and Culture Centre', 16,  9, interval '7 hours',  250),
  ('Hua Hin Food & Wine',           'งานอาหารและไวน์ริมทะเล',                         'Hua Hin Beach',                  18, 17, interval '5 hours',  120),
  ('Muay Thai Championship',        'ศึกมวยไทยชิงแชมป์',                             'Rajadamnern Stadium, Bangkok',    8, 19, interval '4 hours',   50),
  ('Kids Science Fair',             'นิทรรศการวิทยาศาสตร์สำหรับเด็ก',                  'NSM, Pathum Thani',              11, 10, interval '6 hours',  600),
  ('Stand-up Comedy Night',         'คืนเดี่ยวไมโครโฟน',                              'Lido Connect, Bangkok',           3, 20, interval '2 hours',  100),
  ('Data Engineering Bootcamp',     'บูตแคมป์ 1 วันเรื่อง data pipeline',             'Online + Siam, Bangkok',         21,  9, interval '8 hours',   60),
  ('Pattaya Music Festival',        'เทศกาลดนตรีริมหาดพัทยา',                         'Pattaya Beach, Chonburi',        28, 16, interval '7 hours', 2000),
  ('Wine Tasting Evening',          'ชิมไวน์ 6 ชนิดพร้อมซอมเมอลิเยร์',                 'Sukhumvit 11, Bangkok',           1, 19, interval '3 hours',   30)
) AS v(name, description, location, day_offset, start_hour, duration, total_seats)
CROSS JOIN LATERAL (
  -- "date time thai convert to timestamptz"
  SELECT (((now() AT TIME ZONE 'Asia/Bangkok')::date + v.day_offset)::timestamp
          + make_interval(hours => v.start_hour)) AT TIME ZONE 'Asia/Bangkok' AS starts_at
) AS s;

-- booking example for full seats event cannot booking and event has booked
INSERT INTO bookings (user_id, event_id, quantity)
SELECT u.id, e.id, b.quantity
FROM (VALUES
  ('Indie Acoustic Session', 4),
  ('Muay Thai Championship', 2)
) AS b(event_name, quantity)
JOIN events e ON e.name = b.event_name
JOIN users  u ON u.email = 'user@example.com';

-- calculate available_seats from current booking data
-- (invariant: available = total - SUM(booking ที่ยัง active))
UPDATE events e
-- check value for set default 0 by COALESCE
SET available_seats = e.total_seats - COALESCE((
  SELECT SUM(b.quantity) FROM bookings b
  WHERE b.event_id = e.id AND b.status = 'active'
), 0);

-- +goose Down
DELETE FROM bookings;
DELETE FROM events;
DELETE FROM users WHERE email IN ('admin@example.com', 'user@example.com');