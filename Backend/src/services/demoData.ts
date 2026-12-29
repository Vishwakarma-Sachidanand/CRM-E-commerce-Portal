/**
 * Demo dataset used by `npm run db:seed` and by the admin "Reset workspace" action.
 * Ids are fixed UUIDs so that the data can be re-seeded idempotently.
 */

const DAY = 24 * 60 * 60 * 1000;

function iso(daysAgo: number): string {
  return new Date(Date.now() - daysAgo * DAY).toISOString().slice(0, 10);
}

function hoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
}

function dateBack(months: number, days: number): string {
  return iso(months * 30 + days);
}

function followUp(daysAhead: number): string {
  return iso(-daysAhead);
}

const uid = (prefix: string, index: number) => `${prefix}-${String(index).padStart(2, '0')}`;

const ID = {
  course: (n: number) => `10000000-0000-4000-8000-0000000000${uid('', n).slice(1)}`,
  batch: (n: number) => `20000000-0000-4000-8000-0000000000${uid('', n).slice(1)}`,
  student: (n: number) => `30000000-0000-4000-8000-0000000000${uid('', n).slice(1)}`,
  product: (n: number) => `40000000-0000-4000-8000-0000000000${uid('', n).slice(1)}`,
  enquiry: (n: number) => `50000000-0000-4000-8000-0000000000${uid('', n).slice(1)}`,
  payment: (n: number) => `60000000-0000-4000-8000-0000000000${uid('', n).slice(1)}`,
  order: (n: number) => `70000000-0000-4000-8000-0000000000${uid('', n).slice(1)}`,
};

export const DEMO_COURSES = [
  {
    id: ID.course(1), name: 'Advanced Excel & Analytics', code: 'EXL-01', category: 'Online Course',
    duration: '8 weeks', fee: 4999, seats: 40, trainer: 'Ankit Verma', schedule: 'Mon · Wed · Fri, 7:00 PM',
    description: 'Live cohort covering formulas, dashboards, pivot tables and interview-ready spreadsheet cases.',
    status: 'Active', accent: 'cyan',
  },
  {
    id: ID.course(2), name: 'Python Programming', code: 'PY-02', category: 'Online Course',
    duration: '10 weeks', fee: 6999, seats: 35, trainer: 'Shailesh Sharma', schedule: 'Tue · Thu · Sat, 6:30 PM',
    description: 'From core syntax to automation and mini projects, built for absolute beginners.',
    status: 'Active', accent: 'amber',
  },
  {
    id: ID.course(3), name: 'Data Analytics with Power BI', code: 'PBI-03', category: 'Online Course',
    duration: '8 weeks', fee: 6499, seats: 30, trainer: 'Ritu Mehra', schedule: 'Tue · Thu, 7:30 PM',
    description: 'Model data, write DAX measures and ship decision-ready business dashboards.',
    status: 'Active', accent: 'violet',
  },
  {
    id: ID.course(4), name: 'SQL for Data Analysis', code: 'SQL-04', category: 'Online Course',
    duration: '5 weeks', fee: 3499, seats: 25, trainer: 'Ankit Verma', schedule: 'Sat · Sun, 2:00 PM',
    description: 'Practical querying, joins, window functions and real interview problem sets.',
    status: 'Active', accent: 'mint',
  },
  {
    id: ID.course(5), name: 'Computer Fundamentals', code: 'CF-05', category: 'Foundation',
    duration: '6 weeks', fee: 2999, seats: 30, trainer: 'Meenakshi Rao', schedule: 'Mon · Wed · Fri, 9:00 AM',
    description: 'A confident start with operating systems, documents, spreadsheets and internet basics.',
    status: 'Active', accent: 'blue',
  },
  {
    id: ID.course(6), name: 'Full Stack Web Development', code: 'MERN-06', category: 'IT & Software',
    duration: '12 weeks', fee: 14999, seats: 30, trainer: 'Shailesh Sharma', schedule: 'Mon · Wed · Fri, 6:00 PM',
    description: 'Build and deploy full-stack apps with React, Node.js, Express, MongoDB and REST APIs.',
    status: 'Active', accent: 'cyan',
  },
  {
    id: ID.course(7), name: 'Artificial Intelligence & Machine Learning', code: 'AI-07', category: 'AI & Data Science',
    duration: '12 weeks', fee: 17999, seats: 25, trainer: 'Ritu Mehra', schedule: 'Tue · Thu · Sat, 7:00 PM',
    description: 'Python, statistics, model building and generative AI tools through guided projects.',
    status: 'Active', accent: 'violet',
  },
  {
    id: ID.course(8), name: 'Data Science with Python', code: 'DS-08', category: 'AI & Data Science',
    duration: '10 weeks', fee: 12999, seats: 25, trainer: 'Ritu Mehra', schedule: 'Mon · Wed · Fri, 7:30 PM',
    description: 'NumPy, pandas, visualisation and machine learning applied to real datasets.',
    status: 'Active', accent: 'mint',
  },
  {
    id: ID.course(9), name: 'Java Programming', code: 'JAVA-09', category: 'IT & Software',
    duration: '8 weeks', fee: 9999, seats: 25, trainer: 'Ankit Verma', schedule: 'Tue · Thu, 8:00 AM',
    description: 'Core Java, object-oriented design, collections, JDBC and interview problem solving.',
    status: 'Active', accent: 'amber',
  },
  {
    id: ID.course(10), name: 'Software Testing (Manual + Automation)', code: 'QA-10', category: 'IT & Software',
    duration: '8 weeks', fee: 9999, seats: 20, trainer: 'Shailesh Sharma', schedule: 'Sat · Sun, 11:00 AM',
    description: 'Test case design, Selenium automation, API testing and defect tracking on live projects.',
    status: 'Active', accent: 'blue',
  },
  {
    id: ID.course(11), name: 'Cloud & DevOps Fundamentals', code: 'DO-11', category: 'IT & Software',
    duration: '6 weeks', fee: 8999, seats: 20, trainer: 'Ankit Verma', schedule: 'Wed · Fri, 8:00 PM',
    description: 'Linux basics, AWS core services, Docker containers, CI pipelines and deployment workflows.',
    status: 'Active', accent: 'cyan',
  },
  {
    id: ID.course(12), name: 'Hardware & Networking', code: 'HN-12', category: 'IT & Software',
    duration: '6 weeks', fee: 6999, seats: 20, trainer: 'Meenakshi Rao', schedule: 'Mon · Wed · Fri, 5:00 PM',
    description: 'PC assembly, Windows Server, LAN/WAN configuration and hands-on troubleshooting.',
    status: 'Active', accent: 'mint',
  },
  {
    id: ID.course(13), name: 'AutoCAD for Engineers', code: 'CAD-13', category: 'Engineering',
    duration: '6 weeks', fee: 7999, seats: 20, trainer: 'Rohit Kashyap', schedule: 'Tue · Thu · Sat, 5:00 PM',
    description: '2D drafting, 3D modelling and layout plotting for civil, mechanical and electrical work.',
    status: 'Active', accent: 'blue',
  },
  {
    id: ID.course(14), name: 'Civil Estimation & Surveying', code: 'CIV-14', category: 'Engineering',
    duration: '8 weeks', fee: 9999, seats: 20, trainer: 'Rohit Kashyap', schedule: 'Sat · Sun, 10:00 AM',
    description: 'Quantity surveying, BOQ preparation, rate analysis and site-level estimation practice.',
    status: 'Active', accent: 'amber',
  },
  {
    id: ID.course(15), name: 'Tally Prime with GST', code: 'TLY-15', category: 'Accounting & Finance',
    duration: '6 weeks', fee: 5999, seats: 30, trainer: 'Priyanka Jain', schedule: 'Mon · Wed · Fri, 11:00 AM',
    description: 'Voucher entries, GST returns, payroll, inventory and balance sheet practice.',
    status: 'Active', accent: 'violet',
  },
  {
    id: ID.course(16), name: 'Digital Marketing with AI', code: 'DM-16', category: 'Design & Marketing',
    duration: '8 weeks', fee: 8999, seats: 25, trainer: 'Nidhi Kapoor', schedule: 'Tue · Thu, 6:00 PM',
    description: 'SEO, Google Ads, social campaigns and AI tools for content and creatives.',
    status: 'Active', accent: 'amber',
  },
  {
    id: ID.course(17), name: 'Graphic Design (Photoshop & CorelDRAW)', code: 'GD-17', category: 'Design & Marketing',
    duration: '6 weeks', fee: 6999, seats: 25, trainer: 'Nidhi Kapoor', schedule: 'Mon · Wed · Fri, 4:00 PM',
    description: 'Poster, logo and social media design with print-ready file preparation.',
    status: 'Active', accent: 'cyan',
  },
  {
    id: ID.course(18), name: 'CCC / O Level (NIELIT)', code: 'CCC-18', category: 'Foundation',
    duration: '8 weeks', fee: 4999, seats: 40, trainer: 'Meenakshi Rao', schedule: 'Tue · Thu · Sat, 9:00 AM',
    description: 'Complete syllabus coverage with practice tests for CCC and O Level certification.',
    status: 'Active', accent: 'mint',
  },
  {
    id: ID.course(19), name: 'Spoken English & Interview Preparation', code: 'ENG-19', category: 'Foundation',
    duration: '4 weeks', fee: 3999, seats: 25, trainer: 'Nidhi Kapoor', schedule: 'Mon · Wed · Fri, 8:00 AM',
    description: 'Daily speaking drills, grammar refresh and mock interview practice.',
    status: 'Active', accent: 'blue',
  },
] as const;

export const DEMO_BATCHES = [
  { id: ID.batch(1), course_id: ID.course(1), name: 'Excel Evening A', days: 'Mon · Wed · Fri', time: '7:00 PM', trainer: 'Ankit Verma', capacity: 25 },
  { id: ID.batch(2), course_id: ID.course(1), name: 'Excel Weekend', days: 'Sat · Sun', time: '11:00 AM', trainer: 'Ankit Verma', capacity: 20 },
  { id: ID.batch(3), course_id: ID.course(2), name: 'Python Evening', days: 'Tue · Thu · Sat', time: '6:30 PM', trainer: 'Shailesh Sharma', capacity: 25 },
  { id: ID.batch(4), course_id: ID.course(2), name: 'Python Morning', days: 'Mon · Wed · Fri', time: '8:00 AM', trainer: 'Shailesh Sharma', capacity: 20 },
  { id: ID.batch(5), course_id: ID.course(3), name: 'Power BI Pro', days: 'Tue · Thu', time: '7:30 PM', trainer: 'Ritu Mehra', capacity: 20 },
  { id: ID.batch(6), course_id: ID.course(4), name: 'SQL Sprint', days: 'Sat · Sun', time: '2:00 PM', trainer: 'Ankit Verma', capacity: 20 },
  { id: ID.batch(7), course_id: ID.course(5), name: 'Fundamentals Batch', days: 'Mon · Wed · Fri', time: '9:00 AM', trainer: 'Meenakshi Rao', capacity: 25 },
  { id: ID.batch(8), course_id: ID.course(6), name: 'MERN Evening Batch', days: 'Mon · Wed · Fri', time: '6:00 PM', trainer: 'Shailesh Sharma', capacity: 25 },
  { id: ID.batch(9), course_id: ID.course(7), name: 'AI/ML Weekend Batch', days: 'Tue · Thu · Sat', time: '7:00 PM', trainer: 'Ritu Mehra', capacity: 20 },
  { id: ID.batch(10), course_id: ID.course(8), name: 'Data Science Evening', days: 'Mon · Wed · Fri', time: '7:30 PM', trainer: 'Ritu Mehra', capacity: 20 },
  { id: ID.batch(11), course_id: ID.course(9), name: 'Java Morning Batch', days: 'Tue · Thu', time: '8:00 AM', trainer: 'Ankit Verma', capacity: 20 },
  { id: ID.batch(12), course_id: ID.course(10), name: 'QA Weekend Batch', days: 'Sat · Sun', time: '11:00 AM', trainer: 'Shailesh Sharma', capacity: 20 },
  { id: ID.batch(13), course_id: ID.course(11), name: 'DevOps Evening Batch', days: 'Wed · Fri', time: '8:00 PM', trainer: 'Ankit Verma', capacity: 20 },
  { id: ID.batch(14), course_id: ID.course(12), name: 'Networking Evening Batch', days: 'Mon · Wed · Fri', time: '5:00 PM', trainer: 'Meenakshi Rao', capacity: 20 },
  { id: ID.batch(15), course_id: ID.course(13), name: 'AutoCAD Evening Batch', days: 'Tue · Thu · Sat', time: '5:00 PM', trainer: 'Rohit Kashyap', capacity: 20 },
  { id: ID.batch(16), course_id: ID.course(14), name: 'Civil Weekend Batch', days: 'Sat · Sun', time: '10:00 AM', trainer: 'Rohit Kashyap', capacity: 20 },
  { id: ID.batch(17), course_id: ID.course(15), name: 'Tally Morning Batch', days: 'Mon · Wed · Fri', time: '11:00 AM', trainer: 'Priyanka Jain', capacity: 25 },
  { id: ID.batch(18), course_id: ID.course(16), name: 'Digital Marketing Evening', days: 'Tue · Thu', time: '6:00 PM', trainer: 'Nidhi Kapoor', capacity: 20 },
  { id: ID.batch(19), course_id: ID.course(17), name: 'Graphic Design Afternoon', days: 'Mon · Wed · Fri', time: '4:00 PM', trainer: 'Nidhi Kapoor', capacity: 20 },
  { id: ID.batch(20), course_id: ID.course(18), name: 'CCC Morning Batch', days: 'Tue · Thu · Sat', time: '9:00 AM', trainer: 'Meenakshi Rao', capacity: 30 },
  { id: ID.batch(21), course_id: ID.course(19), name: 'Spoken English Morning Batch', days: 'Mon · Wed · Fri', time: '8:00 AM', trainer: 'Nidhi Kapoor', capacity: 20 },
];

const students: Array<[string, string, string, number, number, number, number, string]> = [
  ['Priya Verma', '+91 98110 45231', 'priya.verma@example.com', 1, 1, 0, 4, 'Active'],
  ['Rohit Sharma', '+91 98715 20348', 'rohit.sharma@example.com', 2, 3, 1, 22, 'Active'],
  ['Neha Gupta', '+91 99104 77821', 'neha.gupta@example.com', 3, 5, 1, 10, 'Active'],
  ['Amit Singh', '+91 98188 61042', 'amit.singh@example.com', 4, 6, 0, 8, 'Active'],
  ['Rohan Sharma', '+91 97176 33090', 'rohan.sharma@example.com', 2, 4, 1, 14, 'Active'],
  ['Ananya Iyer', '+91 98993 14506', 'ananya.iyer@example.com', 1, 2, 2, 12, 'Active'],
  ['Kabir Malhotra', '+91 99530 88117', 'kabir.malhotra@example.com', 5, 7, 0, 15, 'Active'],
  ['Simran Kaur', '+91 98101 50274', 'simran.kaur@example.com', 3, 5, 1, 25, 'Active'],
  ['Arjun Mehta', '+91 98735 41662', 'arjun.mehta@example.com', 2, 3, 2, 3, 'Active'],
  ['Ishita Rao', '+91 98117 93025', 'ishita.rao@example.com', 1, 1, 3, 9, 'Active'],
  ['Aditya Nair', '+91 98991 65503', 'aditya.nair@example.com', 4, 6, 4, 18, 'Completed'],
  ['Meera Joshi', '+91 99101 28439', 'meera.joshi@example.com', 5, 7, 5, 7, 'Active'],
  ['Sahil Khan', '+91 97170 50216', 'sahil.khan@example.com', 1, 1, 0, 18, 'On Hold'],
  ['Tanvi Deshmukh', '+91 98718 63902', 'tanvi.deshmukh@example.com', 3, 5, 0, 20, 'Active'],
];

export const DEMO_STUDENTS = students.map(([name, phone, email, course, batch, months, days, status], index) => ({
  id: ID.student(index + 1),
  name,
  phone,
  email,
  course_id: ID.course(course),
  batch_id: ID.batch(batch),
  admission_date: dateBack(months, days),
  status,
  total_fee: DEMO_COURSES[course - 1].fee,
}));

const payments: Array<[number, number, number, number, string, string]> = [
  [1, 4999, 0, 5, 'UPI', 'Full course fee'],
  [2, 5000, 1, 22, 'UPI', 'First instalment'],
  [3, 6499, 1, 11, 'Card', 'Full course fee'],
  [4, 1500, 0, 10, 'Cash', 'Part payment'],
  [5, 6999, 1, 15, 'UPI', 'Full course fee'],
  [6, 4999, 2, 12, 'Bank Transfer', 'Full course fee'],
  [7, 1999, 0, 14, 'UPI', 'First instalment'],
  [8, 3000, 1, 25, 'Cash', 'First instalment'],
  [9, 6999, 2, 4, 'UPI', 'Full course fee'],
  [10, 4999, 3, 10, 'UPI', 'Full course fee'],
  [11, 3499, 4, 19, 'UPI', 'Full course fee'],
  [12, 2999, 5, 8, 'Cash', 'Full course fee'],
  [14, 2500, 0, 19, 'UPI', 'First instalment'],
];

export const DEMO_PAYMENTS = payments.map(([student, amount, months, days, mode, note], index) => ({
  id: ID.payment(index + 1),
  student_id: ID.student(student),
  amount,
  paid_on: dateBack(months, days),
  mode,
  receipt_no: `ST-RCP-${2041 - index}`,
  note,
}));

const enquiries: Array<[string, string, number, string, string, string | null, string, string, number]> = [
  ['Ritu Bansal', '+91 98119 30284', 1, 'Instagram', 'New', followUp(1), 'Asked about weekend batch timings and EMI options.', 'Batch timing', 2],
  ['Karan Chawla', '+91 98713 88410', 2, 'Referral', 'Contacted', followUp(0), 'Comparing the Python track with SQL. Send the curriculum side by side.', 'Course details', 6],
  ['Sneha Kapoor', '+91 99105 22176', 3, 'Website', 'Follow-up', followUp(0), 'Requested the Power BI syllabus PDF and a demo class link.', 'Demo class', 9],
  ['Mohit Arora', '+91 98186 44029', 1, 'Walk-in', 'Converted', null, 'Enrolled in the Excel Weekend batch.', 'Admission process', 26],
  ['Pooja Sethi', '+91 97175 60832', 4, 'WhatsApp', 'Follow-up', followUp(2), 'Wants to split the SQL Sprint fee into two instalments.', 'Fee structure', 30],
  ['Vikram Rathore', '+91 99531 70218', 5, 'Google Ads', 'New', followUp(1), 'Walk-in counselling expected this weekend.', 'Course details', 34],
  ['Nidhi Saxena', '+91 98994 13570', 2, 'Instagram', 'Lost', null, 'Postponed joining to the next quarter.', 'Batch timing', 50],
  ['Dev Malhotra', '+91 98736 90421', 3, 'Referral', 'Contacted', followUp(0), 'Following up after the demo class.', 'Demo class', 55],
  ['Aarti Sethi', '+91 98108 77410', 2, 'Website', 'New', followUp(1), 'Wants the Python fee structure and placement details on WhatsApp.', 'Fee structure', 4],
  ['Nikhil Bhardwaj', '+91 98730 11298', 1, 'WhatsApp', 'New', followUp(2), 'Asking about the next Excel batch start date.', 'Batch timing', 8],
];

export const DEMO_ENQUIRIES = enquiries.map(([name, phone, course, source, status, follow, notes, topic, hours], index) => ({
  id: ID.enquiry(index + 1),
  name,
  phone,
  course_id: ID.course(course),
  source,
  status,
  follow_up_at: follow,
  notes,
  topic,
  created_at: hoursAgo(hours),
}));

export const DEMO_PRODUCTS = [
  { id: ID.product(1), name: 'Advanced Excel Course', category: 'Online Course', price: 4999, stock: 30, sku: 'ST-DIG-101', accent: 'cyan', icon: 'table', description: 'Live cohort with dashboards, formulas and interview-ready assignments.', is_active: true },
  { id: ID.product(2), name: 'Python Programming', category: 'Online Course', price: 6999, stock: 24, sku: 'ST-DIG-102', accent: 'amber', icon: 'code', description: 'Ten guided weeks from core syntax to working automation projects.', is_active: true },
  { id: ID.product(3), name: 'Data Analytics Notes', category: 'Study Material', price: 499, stock: 80, sku: 'ST-NOTE-203', accent: 'violet', icon: 'book', description: 'Printed revision notes with formulas, charts and solved cases.', is_active: true },
  { id: ID.product(4), name: 'SQL Practice Workbook', category: 'Books', price: 349, stock: 45, sku: 'ST-BOOK-204', accent: 'mint', icon: 'database', description: '120 query exercises ordered from basics to window functions.', is_active: true },
  { id: ID.product(5), name: 'Power BI Recorded Course', category: 'Recorded Course', price: 2999, stock: 11, sku: 'ST-REC-305', accent: 'blue', icon: 'chart', description: 'Self-paced lessons on modelling, DAX and executive dashboards.', is_active: true },
  { id: ID.product(6), name: 'Computer Fundamentals Kit', category: 'Accessories', price: 899, stock: 12, sku: 'ST-KIT-406', accent: 'rose', icon: 'laptop', description: 'Practice files, shortcut cards and a printed starter handbook.', is_active: true },
  { id: ID.product(7), name: 'Python Starter Notes', category: 'Study Material', price: 299, stock: 52, sku: 'ST-NOTE-207', accent: 'amber', icon: 'file', description: 'A compact syntax companion for the first four weeks of Python.', is_active: true },
  { id: ID.product(8), name: 'Analytics with AI Masterclass', category: 'Recorded Course', price: 3999, stock: 9, sku: 'ST-REC-308', accent: 'violet', icon: 'spark', description: 'Four recorded sessions on practical AI workflows for analysts.', is_active: true },
];

// Orders keep explicit codes so demo numbering matches the receipt series.
export const DEMO_ORDERS = [
  { id: ID.order(1), code: 'ST-1048', customer_name: 'Priya Verma', phone: '+91 98110 45231', product_id: ID.product(1), item_name: 'Advanced Excel Course', qty: 1, unit_price: 4999, amount: 4999, status: 'Paid', ordered_on: iso(1), payment_mode: 'UPI' },
  { id: ID.order(2), code: 'ST-1047', customer_name: 'Amit Singh', phone: '+91 98188 61042', product_id: ID.product(4), item_name: 'SQL Practice Workbook', qty: 1, unit_price: 349, amount: 349, status: 'Shipped', ordered_on: iso(2), payment_mode: 'UPI' },
  { id: ID.order(3), code: 'ST-1046', customer_name: 'Neha Gupta', phone: '+91 99104 77821', product_id: ID.product(2), item_name: 'Python Programming', qty: 1, unit_price: 6999, amount: 6999, status: 'Processing', ordered_on: iso(2), payment_mode: 'Card' },
  { id: ID.order(4), code: 'ST-1045', customer_name: 'Rohan Sharma', phone: '+91 97176 33090', product_id: ID.product(5), item_name: 'Power BI Recorded Course', qty: 1, unit_price: 2999, amount: 2999, status: 'Delivered', ordered_on: iso(4), payment_mode: 'UPI' },
  { id: ID.order(5), code: 'ST-1044', customer_name: 'Simran Kaur', phone: '+91 98101 50274', product_id: ID.product(3), item_name: 'Data Analytics Notes', qty: 1, unit_price: 499, amount: 499, status: 'Paid', ordered_on: iso(5), payment_mode: 'UPI' },
  { id: ID.order(6), code: 'ST-1043', customer_name: 'Kabir Malhotra', phone: '+91 99530 88117', product_id: ID.product(7), item_name: 'Python Starter Notes', qty: 1, unit_price: 299, amount: 299, status: 'Delivered', ordered_on: iso(7), payment_mode: 'Cash' },
];

export function buildDemoAttendance() {
  const rows: Array<{ batch_id: string; student_id: string; session_date: string; status: string }> = [];
  const dates = [iso(0), iso(1), iso(2)];
  DEMO_BATCHES.forEach((batch, batchIndex) => {
    const learners = DEMO_STUDENTS.filter((student) => student.batch_id === batch.id);
    dates.forEach((date, dayIndex) => {
      learners.forEach((student, studentIndex) => {
        const signal = (studentIndex * 3 + batchIndex * 2 + dayIndex * 5) % 13;
        rows.push({
          batch_id: batch.id,
          student_id: student.id,
          session_date: date,
          status: signal === 0 ? 'Absent' : signal === 4 ? 'Late' : 'Present',
        });
      });
    });
  });
  return rows;
}

export const DEMO_ACTIVITIES = [
  { type: 'enquiry', title: 'New enquiry received from Ritu Bansal', meta: 'Advanced Excel & Analytics · Instagram', created_at: hoursAgo(2) },
  { type: 'payment', title: 'Fee payment of ₹4,999 recorded', meta: 'Priya Verma · UPI', created_at: hoursAgo(5) },
  { type: 'order', title: 'New online order created: ST-1048', meta: 'Priya Verma · Advanced Excel Course · ₹4,999', created_at: hoursAgo(8) },
  { type: 'student', title: 'New admission confirmed for Tanvi Deshmukh', meta: 'Data Analytics with Power BI · Power BI Pro', created_at: hoursAgo(16) },
  { type: 'inventory', title: 'Stock updated for Power BI Recorded Course', meta: '11 units now available', created_at: hoursAgo(22) },
  { type: 'course', title: 'New batch opened: Python Morning', meta: 'Python Programming · Mon · Wed · Fri, 8:00 AM', created_at: hoursAgo(30) },
];
