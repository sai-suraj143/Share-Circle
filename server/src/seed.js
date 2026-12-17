import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { connectDatabase } from './config/db.js';
import { User } from './models/User.js';
import { Resource } from './models/Resource.js';
import { BorrowRequest } from './models/BorrowRequest.js';
import { Notification } from './models/Notification.js';
import { runReminderCheck } from './services/reminderService.js';

export async function seedDatabase() {
  await connectDatabase(process.env.MONGODB_URI);

  await Promise.all([
    Notification.deleteMany({}),
    BorrowRequest.deleteMany({}),
    Resource.deleteMany({}),
    User.deleteMany({}),
  ]);

  const demoPasswordHash = await bcrypt.hash('demo1234', 10);

  const [aarav, priya, rohan, sneha, karanveer, diya] = await User.insertMany([
    {
      name: 'Aarav Mehta',
      email: 'aarav.mehta22@paruluniversity.ac.in',
      passwordHash: demoPasswordHash,
      department: 'B.Tech CSE · Sem 6',
      semester: '6th Semester',
      enrollmentId: '2203031050142',
      campusZone: 'PIET Academic Block B',
      verifiedCampusMember: true,
    },
    {
      name: 'Priya Nair',
      email: 'priya.nair23@paruluniversity.ac.in',
      passwordHash: demoPasswordHash,
      department: 'B.Tech ECE · Sem 4',
      semester: '4th Semester',
      enrollmentId: '2303031080094',
      campusZone: 'Central Library Zone',
      verifiedCampusMember: true,
    },
    {
      name: 'Rohan Kulkarni',
      email: 'rohan.kulkarni22@paruluniversity.ac.in',
      passwordHash: demoPasswordHash,
      department: 'Mechatronics · Sem 6',
      semester: '6th Semester',
      enrollmentId: '2203031120041',
      campusZone: 'PIET Robotics Wing',
      verifiedCampusMember: true,
    },
    {
      name: 'Sneha Patel',
      email: 'sneha.patel23@paruluniversity.ac.in',
      passwordHash: demoPasswordHash,
      department: 'Civil Engineering · Sem 4',
      semester: '4th Semester',
      enrollmentId: '2303031020067',
      campusZone: 'Tagore Hostel Wing A',
      verifiedCampusMember: true,
    },
    {
      name: 'Karanveer Singh',
      email: 'karanveer.singh23@paruluniversity.ac.in',
      passwordHash: demoPasswordHash,
      department: 'BBA · Sem 4',
      semester: '4th Semester',
      enrollmentId: '2304011010118',
      campusZone: 'Sports Complex Block',
      verifiedCampusMember: true,
    },
    {
      name: 'Diya Sharma',
      email: 'diya.sharma22@paruluniversity.ac.in',
      passwordHash: demoPasswordHash,
      department: 'B.Des · Sem 6',
      semester: '6th Semester',
      enrollmentId: '2205021040023',
      campusZone: 'Design Studio Block C',
      verifiedCampusMember: true,
    },
  ]);

  const resources = await Resource.insertMany([
    {
      owner: priya._id,
      title: 'Casio FX-991EX ClassWiz Scientific Calculator',
      description:
        'Solar + battery scientific calculator with 552 functions, matrix/vector calculations, and protective slide cover. Ideal for mid-sem & end-sem exams.',
      category: 'Electronics',
      condition: 'Like New',
      imageUrl: '/images/calculator.svg',
      pickupLocation: 'Central Library Courtyard',
      maxLoanDays: 5,
      status: 'available',
    },
    {
      owner: rohan._id,
      title: 'Arduino Uno R3 + 37-in-1 Sensor Kit',
      description:
        'Complete prototyping kit with breadboard, ultrasonic sensor, DHT11, jumper wires, and USB-B cable inside compartmentalized box.',
      category: 'Lab Gear',
      condition: 'Good',
      imageUrl: '/images/arduino.svg',
      pickupLocation: 'PIET Robotics Lab Entrance',
      maxLoanDays: 10,
      status: 'available',
    },
    {
      owner: aarav._id,
      title: 'Introduction to Algorithms (CLRS, 4th Edition)',
      description:
        'Hardcover reference textbook with clean pages and zero pen markings. Great for DSA interview prep and semester coursework.',
      category: 'Textbooks',
      condition: 'Like New',
      imageUrl: '/images/textbook.svg',
      pickupLocation: 'Subhash Chandra Bose Block Lobby',
      maxLoanDays: 14,
      status: 'borrowed',
    },
    {
      owner: sneha._id,
      title: 'Mini Engineering Drafter & Drawing Board',
      description:
        'Omega mini drafter with steel scale and A2 drawing clip board. Used for 1st-year Engineering Graphics labs.',
      category: 'Lab Gear',
      condition: 'Good',
      imageUrl: '/images/drafter.svg',
      pickupLocation: 'Tagore Hostel Common Room',
      maxLoanDays: 7,
      status: 'available',
    },
    {
      owner: karanveer._id,
      title: 'Yonex Astrox Badminton Set (2 Rackets + Shuttles)',
      description:
        'Lightweight graphite pair with fresh grip tape and 6 nylon shuttles. Available for evening court sessions at the sports complex.',
      category: 'Sports',
      condition: 'Good',
      imageUrl: '/images/badminton.svg',
      pickupLocation: 'University Sports Complex Desk',
      maxLoanDays: 3,
      status: 'available',
    },
    {
      owner: diya._id,
      title: 'Boya BY-M1 Lavalier Lapel Microphone (6m Cable)',
      description:
        'Omnidirectional condenser mic with 3.5mm TRRS jack and camera/smartphone switch. Useful for project demo videos and hackathon pitches.',
      category: 'Electronics',
      condition: 'Like New',
      imageUrl: '/images/microphone.svg',
      pickupLocation: 'Design Studio Block C',
      maxLoanDays: 4,
      status: 'available',
    },
    {
      owner: aarav._id,
      title: 'Cotton Chemistry Lab Coat (Size M) + Safety Goggles',
      description:
        'Freshly laundered white lab coat with anti-splash safety goggles. Required for wet-lab practicals and Viva sessions.',
      category: 'Lab Gear',
      condition: 'Like New',
      imageUrl: '/images/labcoat.svg',
      pickupLocation: 'Applied Sciences Ground Floor',
      maxLoanDays: 5,
      status: 'available',
    },
    {
      owner: rohan._id,
      title: 'USB-C 7-in-1 Multiport Hub (HDMI 4K + Ethernet)',
      description:
        'Aluminum dock with HDMI, Gigabit Ethernet, and 3x USB-A ports for lab presentations on classroom projectors.',
      category: 'Dorm & Studio',
      condition: 'Like New',
      imageUrl: '/images/usbhub.svg',
      pickupLocation: 'PIET Academic Block B',
      maxLoanDays: 3,
      status: 'borrowed',
    },
  ]);

  const byTitle = (t) => resources.find((r) => r.title.startsWith(t));
  const now = new Date();
  const utcDay = (offset) =>
    new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + offset),
    );

  await BorrowRequest.insertMany([
    {
      resource: byTitle('USB-C 7-in-1')._id,
      borrower: aarav._id,
      owner: rohan._id,
      startDate: utcDay(-1),
      endDate: utcDay(1),
      note: 'Needed for capstone presentation in Auditorium 2.',
      status: 'ACTIVE',
      handoverAt: utcDay(-1),
    },
    {
      resource: byTitle('Casio FX-991EX')._id,
      borrower: aarav._id,
      owner: priya._id,
      startDate: utcDay(1),
      endDate: utcDay(4),
      note: 'Need for Numerical Methods practical exam on Friday.',
      status: 'PENDING',
    },
    {
      resource: byTitle('Introduction to Algorithms')._id,
      borrower: priya._id,
      owner: aarav._id,
      startDate: utcDay(-3),
      endDate: utcDay(6),
      note: 'Preparing for winter coding contest; will return next week.',
      status: 'ACTIVE',
      handoverAt: utcDay(-3),
    },
    {
      resource: byTitle('Cotton Chemistry Lab Coat')._id,
      borrower: sneha._id,
      owner: aarav._id,
      startDate: utcDay(1),
      endDate: utcDay(3),
      note: 'Have an extra practical assessment tomorrow at 10 AM.',
      status: 'PENDING',
    },
    {
      resource: byTitle('Yonex Astrox')._id,
      borrower: aarav._id,
      owner: karanveer._id,
      startDate: utcDay(2),
      endDate: utcDay(4),
      note: 'Booked for evening inter-hostel doubles match.',
      status: 'APPROVED',
    },
  ]);

  const reminderSummary = await runReminderCheck();

  console.log(
    `Seeded ${resources.length} resources, 6 verified students, 5 borrow requests, and ${reminderSummary.generatedCount} reminders.`,
  );
}

// Run directly via `npm run seed`
const isDirectRun =
  process.argv[1] && process.argv[1].endsWith('seed.js');

if (isDirectRun) {
  seedDatabase()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}
