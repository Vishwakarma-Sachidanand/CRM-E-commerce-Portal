-- STech CRM · core IT, AI & engineering course catalogue
-- Adds the flagship courses an admission desk needs beyond the starter five,
-- each with one starter batch so students can be admitted right away.

insert into public.courses (id, name, code, category, duration, fee, seats, trainer, schedule, description, status, accent) values
  ('10000000-0000-4000-8000-000000000006', 'Full Stack Web Development', 'MERN-06', 'IT & Software', '12 weeks', 14999, 30, 'Shailesh Sharma', 'Mon · Wed · Fri, 6:00 PM', 'Build and deploy full-stack apps with React, Node.js, Express, MongoDB and REST APIs.', 'Active', 'cyan'),
  ('10000000-0000-4000-8000-000000000007', 'Artificial Intelligence & Machine Learning', 'AI-07', 'AI & Data Science', '12 weeks', 17999, 25, 'Ritu Mehra', 'Tue · Thu · Sat, 7:00 PM', 'Python, statistics, model building and generative AI tools through guided projects.', 'Active', 'violet'),
  ('10000000-0000-4000-8000-000000000008', 'Data Science with Python', 'DS-08', 'AI & Data Science', '10 weeks', 12999, 25, 'Ritu Mehra', 'Mon · Wed · Fri, 7:30 PM', 'NumPy, pandas, visualisation and machine learning applied to real datasets.', 'Active', 'mint'),
  ('10000000-0000-4000-8000-000000000009', 'Java Programming', 'JAVA-09', 'IT & Software', '8 weeks', 9999, 25, 'Ankit Verma', 'Tue · Thu, 8:00 AM', 'Core Java, object-oriented design, collections, JDBC and interview problem solving.', 'Active', 'amber'),
  ('10000000-0000-4000-8000-000000000010', 'Software Testing (Manual + Automation)', 'QA-10', 'IT & Software', '8 weeks', 9999, 20, 'Shailesh Sharma', 'Sat · Sun, 11:00 AM', 'Test case design, Selenium automation, API testing and defect tracking on live projects.', 'Active', 'blue'),
  ('10000000-0000-4000-8000-000000000011', 'Cloud & DevOps Fundamentals', 'DO-11', 'IT & Software', '6 weeks', 8999, 20, 'Ankit Verma', 'Wed · Fri, 8:00 PM', 'Linux basics, AWS core services, Docker containers, CI pipelines and deployment workflows.', 'Active', 'cyan'),
  ('10000000-0000-4000-8000-000000000012', 'Hardware & Networking', 'HN-12', 'IT & Software', '6 weeks', 6999, 20, 'Meenakshi Rao', 'Mon · Wed · Fri, 5:00 PM', 'PC assembly, Windows Server, LAN/WAN configuration and hands-on troubleshooting.', 'Active', 'mint'),
  ('10000000-0000-4000-8000-000000000013', 'AutoCAD for Engineers', 'CAD-13', 'Engineering', '6 weeks', 7999, 20, 'Rohit Kashyap', 'Tue · Thu · Sat, 5:00 PM', '2D drafting, 3D modelling and layout plotting for civil, mechanical and electrical work.', 'Active', 'blue'),
  ('10000000-0000-4000-8000-000000000014', 'Civil Estimation & Surveying', 'CIV-14', 'Engineering', '8 weeks', 9999, 20, 'Rohit Kashyap', 'Sat · Sun, 10:00 AM', 'Quantity surveying, BOQ preparation, rate analysis and site-level estimation practice.', 'Active', 'amber'),
  ('10000000-0000-4000-8000-000000000015', 'Tally Prime with GST', 'TLY-15', 'Accounting & Finance', '6 weeks', 5999, 30, 'Priyanka Jain', 'Mon · Wed · Fri, 11:00 AM', 'Voucher entries, GST returns, payroll, inventory and balance sheet practice.', 'Active', 'violet'),
  ('10000000-0000-4000-8000-000000000016', 'Digital Marketing with AI', 'DM-16', 'Design & Marketing', '8 weeks', 8999, 25, 'Nidhi Kapoor', 'Tue · Thu, 6:00 PM', 'SEO, Google Ads, social campaigns and AI tools for content and creatives.', 'Active', 'amber'),
  ('10000000-0000-4000-8000-000000000017', 'Graphic Design (Photoshop & CorelDRAW)', 'GD-17', 'Design & Marketing', '6 weeks', 6999, 25, 'Nidhi Kapoor', 'Mon · Wed · Fri, 4:00 PM', 'Poster, logo and social media design with print-ready file preparation.', 'Active', 'cyan'),
  ('10000000-0000-4000-8000-000000000018', 'CCC / O Level (NIELIT)', 'CCC-18', 'Foundation', '8 weeks', 4999, 40, 'Meenakshi Rao', 'Tue · Thu · Sat, 9:00 AM', 'Complete syllabus coverage with practice tests for CCC and O Level certification.', 'Active', 'mint'),
  ('10000000-0000-4000-8000-000000000019', 'Spoken English & Interview Preparation', 'ENG-19', 'Foundation', '4 weeks', 3999, 25, 'Nidhi Kapoor', 'Mon · Wed · Fri, 8:00 AM', 'Daily speaking drills, grammar refresh and mock interview practice.', 'Active', 'blue')
on conflict (id) do nothing;

insert into public.batches (id, course_id, name, days, time, trainer, capacity) values
  ('20000000-0000-4000-8000-000000000008', '10000000-0000-4000-8000-000000000006', 'MERN Evening Batch', 'Mon · Wed · Fri', '6:00 PM', 'Shailesh Sharma', 25),
  ('20000000-0000-4000-8000-000000000009', '10000000-0000-4000-8000-000000000007', 'AI/ML Weekend Batch', 'Tue · Thu · Sat', '7:00 PM', 'Ritu Mehra', 20),
  ('20000000-0000-4000-8000-000000000010', '10000000-0000-4000-8000-000000000008', 'Data Science Evening', 'Mon · Wed · Fri', '7:30 PM', 'Ritu Mehra', 20),
  ('20000000-0000-4000-8000-000000000011', '10000000-0000-4000-8000-000000000009', 'Java Morning Batch', 'Tue · Thu', '8:00 AM', 'Ankit Verma', 20),
  ('20000000-0000-4000-8000-000000000012', '10000000-0000-4000-8000-000000000010', 'QA Weekend Batch', 'Sat · Sun', '11:00 AM', 'Shailesh Sharma', 20),
  ('20000000-0000-4000-8000-000000000013', '10000000-0000-4000-8000-000000000011', 'DevOps Evening Batch', 'Wed · Fri', '8:00 PM', 'Ankit Verma', 20),
  ('20000000-0000-4000-8000-000000000014', '10000000-0000-4000-8000-000000000012', 'Networking Evening Batch', 'Mon · Wed · Fri', '5:00 PM', 'Meenakshi Rao', 20),
  ('20000000-0000-4000-8000-000000000015', '10000000-0000-4000-8000-000000000013', 'AutoCAD Evening Batch', 'Tue · Thu · Sat', '5:00 PM', 'Rohit Kashyap', 20),
  ('20000000-0000-4000-8000-000000000016', '10000000-0000-4000-8000-000000000014', 'Civil Weekend Batch', 'Sat · Sun', '10:00 AM', 'Rohit Kashyap', 20),
  ('20000000-0000-4000-8000-000000000017', '10000000-0000-4000-8000-000000000015', 'Tally Morning Batch', 'Mon · Wed · Fri', '11:00 AM', 'Priyanka Jain', 25),
  ('20000000-0000-4000-8000-000000000018', '10000000-0000-4000-8000-000000000016', 'Digital Marketing Evening', 'Tue · Thu', '6:00 PM', 'Nidhi Kapoor', 20),
  ('20000000-0000-4000-8000-000000000019', '10000000-0000-4000-8000-000000000017', 'Graphic Design Afternoon', 'Mon · Wed · Fri', '4:00 PM', 'Nidhi Kapoor', 20),
  ('20000000-0000-4000-8000-000000000020', '10000000-0000-4000-8000-000000000018', 'CCC Morning Batch', 'Tue · Thu · Sat', '9:00 AM', 'Meenakshi Rao', 30),
  ('20000000-0000-4000-8000-000000000021', '10000000-0000-4000-8000-000000000019', 'Spoken English Morning Batch', 'Mon · Wed · Fri', '8:00 AM', 'Nidhi Kapoor', 20)
on conflict (id) do nothing;
