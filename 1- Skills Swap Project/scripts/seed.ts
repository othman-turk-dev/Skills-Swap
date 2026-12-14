import { NestFactory } from '@nestjs/core';
import * as bcrypt from 'bcrypt';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  DataSource,
  DeepPartial,
  EntityManager,
  FindOptionsWhere,
  ObjectLiteral,
  Repository,
} from 'typeorm';
import { AppModule } from '../src/app.module';
import { BalanceHold } from '../src/balance-holds/entities/balance-hold.entity';
import { BalanceTransaction } from '../src/balance-transactions/entities/balance-transaction.entity';
import { Badge } from '../src/badges/entity/badges.entity';
import { ConnectRequest } from '../src/connect-requests/entity/connect-requests.entity';
import { DisputeEvidence } from '../src/disputes/entity/dispute-evidence.entity';
import { DisputeSubmission } from '../src/disputes/entity/dispute-submission.entity';
import { Dispute } from '../src/disputes/entity/disputes.entity';
import { DisputeDecision } from '../src/disputes/dto/resolve-dispute.dto';
import { Governorate } from '../src/governorates/entity/governorates.entity';
import { Language } from '../src/languages/entity/languages.entity';
import { Lesson } from '../src/lessons/entity/lessons.entity';
import { Payment } from '../src/payments/entities/payment.entity';
import { Review } from '../src/reviews/entity/reviews.entity';
import { Setting } from '../src/settings/entities/settings.entity';
import { SkillRequest } from '../src/skill-requests/entity/skill-requests.entity';
import { Skill } from '../src/skills/entitiy/skills.entity';
import {
  BalanceHoldStatus,
  ConnectRequestStatus,
  DisputeStatus,
  ExperienceLevel,
  LessonStatus,
  SkillRequestStatus,
  SkillType,
  TransactionType,
  UserStatus,
  WarningType,
} from '../src/tools/enums/enums';
import { UserBadge } from '../src/user-badges/entity/user-badges.entity';
import { UserLanguage } from '../src/user-languages/entity/user-languages.entity';
import { UserSkill } from '../src/user-skills/entity/user-skills.entity';
import { UserSocialLink } from '../src/user-social-links/entity/user-social-links.entity';
import { UserWarning } from '../src/user-warnings/entity/user-warnings.entity';
import { User } from '../src/users/entity/users.entity';

let seedAdminPhone = '96390000000';
const seedStartedAt = new Date();
const dayInMilliseconds = 24 * 60 * 60 * 1000;

const governorateNames = [
  'Damascus',
  'Rural Damascus',
  'Aleppo',
  'Homs',
  'Hama',
  'Latakia',
  'Tartus',
  'Idlib',
  'Daraa',
  'As-Suwayda',
  'Deir ez-Zor',
  'Raqqa',
  'Al-Hasakah',
  'Quneitra',
];

const languageNames = ['Arabic', 'English', 'French', 'Turkish', 'German'];

const skillDefinitions = [
  { name: 'Arabic', description: 'Arabic conversation, grammar, and writing' },
  { name: 'English', description: 'English conversation and writing practice' },
  { name: 'French', description: 'French conversation and language basics' },
  { name: 'German', description: 'German conversation and language basics' },
  { name: 'Turkish', description: 'Turkish conversation and language basics' },
  {
    name: 'Python',
    description: 'Python programming fundamentals and projects',
  },
  {
    name: 'JavaScript',
    description: 'JavaScript for interactive web applications',
  },
  {
    name: 'TypeScript',
    description: 'Typed JavaScript and application design',
  },
  {
    name: 'React',
    description: 'React components, hooks, and frontend patterns',
  },
  { name: 'Node.js', description: 'Backend development with Node.js' },
  { name: 'SQL', description: 'Relational database queries and data modeling' },
  {
    name: 'Data Analysis',
    description: 'Spreadsheets, data cleaning, and insights',
  },
  {
    name: 'Graphic Design',
    description: 'Visual communication and graphic design',
  },
  {
    name: 'UI/UX Design',
    description: 'User research, wireframes, and interface design',
  },
  {
    name: 'Photography',
    description: 'Camera fundamentals, composition, and lighting',
  },
  {
    name: 'Video Editing',
    description: 'Editing workflow, pacing, and storytelling',
  },
  {
    name: 'Digital Marketing',
    description: 'Digital campaigns and audience analytics',
  },
  {
    name: 'Content Writing',
    description: 'Clear writing for web and social channels',
  },
  {
    name: 'Translation',
    description: 'Arabic and English translation practice',
  },
  {
    name: 'Mathematics',
    description: 'School and university mathematics tutoring',
  },
  {
    name: 'Physics',
    description: 'Physics concepts and problem-solving practice',
  },
  {
    name: 'Chemistry',
    description: 'Chemistry foundations and exam preparation',
  },
  { name: 'Cooking', description: 'Everyday cooking techniques and recipes' },
  {
    name: 'Sewing',
    description: 'Garment repair, patterns, and sewing basics',
  },
  {
    name: 'Guitar',
    description: 'Guitar fundamentals, chords, and practice plans',
  },
];

const badgeDefinitions = [
  {
    name: 'Reliable Mentor',
    description: 'Consistently delivers dependable lessons',
  },
  {
    name: 'Active Learner',
    description: 'Regularly participates in learning sessions',
  },
  {
    name: 'Community Builder',
    description: 'Makes the Skills Hub community stronger',
  },
  {
    name: 'Great Communicator',
    description: 'Communicates clearly and respectfully',
  },
  {
    name: 'Learning Champion',
    description: 'Shows ongoing commitment to learning',
  },
];

const firstNames = [
  'Maya',
  'Omar',
  'Lina',
  'Youssef',
  'Nour',
  'Sami',
  'Rana',
  'Karim',
  'Salma',
  'Tarek',
];

const lastNames = [
  'Hassan',
  'Khaled',
  'Ahmad',
  'Ali',
  'Saleh',
  'Ibrahim',
  'Mahmoud',
  'Nasser',
  'Abbas',
  'Haddad',
];

const skillRequestDefinitions = [
  {
    name: 'Mobile App Testing',
    type: SkillType.OFFER,
    description: 'Manual testing for Android and iOS applications.',
  },
  {
    name: 'Public Speaking',
    type: SkillType.SEEK,
    description: 'Practice presentations and speaking with confidence.',
  },
  {
    name: 'Excel Dashboards',
    type: SkillType.OFFER,
    description: 'Build practical reports and dashboards in Excel.',
  },
  {
    name: 'Arabic Calligraphy',
    type: SkillType.OFFER,
    description: 'Traditional Arabic lettering and calligraphy basics.',
  },
  {
    name: 'Cybersecurity Basics',
    type: SkillType.SEEK,
    description: 'Learn account security and defensive security fundamentals.',
  },
  {
    name: 'Machine Learning',
    type: SkillType.SEEK,
    description: 'Study introductory machine-learning concepts and examples.',
  },
  {
    name: 'Podcast Production',
    type: SkillType.OFFER,
    description: 'Plan, record, and edit a short podcast episode.',
  },
  {
    name: 'AutoCAD',
    type: SkillType.SEEK,
    description: 'Learn drafting and introductory technical drawings.',
  },
  {
    name: 'Business English',
    type: SkillType.OFFER,
    description: 'Practice professional English for workplace situations.',
  },
  {
    name: 'First Aid',
    type: SkillType.SEEK,
    description: 'Learn introductory, safety-focused first-aid concepts.',
  },
  {
    name: '3D Modeling',
    type: SkillType.OFFER,
    description: 'Create and refine beginner 3D models.',
  },
  {
    name: 'Project Management',
    type: SkillType.SEEK,
    description: 'Practice planning, tracking, and delivering small projects.',
  },
  {
    name: 'Handmade Soap',
    type: SkillType.OFFER,
    description: 'Learn safe, small-batch handmade soap techniques.',
  },
  {
    name: 'Statistics',
    type: SkillType.SEEK,
    description: 'Understand descriptive statistics and common distributions.',
  },
  {
    name: 'SEO Writing',
    type: SkillType.OFFER,
    description: 'Write useful, search-friendly web content.',
  },
  {
    name: 'Mobile Photography',
    type: SkillType.SEEK,
    description: 'Improve composition and lighting with a phone camera.',
  },
];

const disputeEvidenceCases = [
  {
    reason: 'The learner reports that the scheduled lesson did not take place.',
    learnerClaim:
      'I joined the agreed room at the scheduled time and waited for the full session window.',
    teacherClaim:
      'I joined late after a connection problem and could not confirm whether the learner was still waiting.',
    learnerEvidence: [
      'Session: introductory English conversation',
      'Scheduled duration: 60 minutes',
      'Learner joined at 10:02 and remained until 10:52',
      'The attendance export shows no teacher connection before 10:41',
    ],
    teacherEvidence: [
      'The teacher reports a router outage between 10:05 and 10:38',
      'A connection log shows the teacher joined at 10:41',
      'The lesson was not restarted after the late arrival',
    ],
  },
  {
    reason:
      'The learner disputes the duration recorded for a completed lesson.',
    learnerClaim:
      'The booking was for 90 minutes, but the call ended after roughly 45 minutes.',
    teacherClaim:
      'I ended early because the learner had completed the planned exercise and agreed to finish.',
    learnerEvidence: [
      'Booking confirmation: 90 minutes of Python tutoring',
      'Call log: 14:00 to 14:47',
      'The learner message sent at 14:49 asks about the remaining time',
    ],
    teacherEvidence: [
      'The lesson outline contains one completed Python exercise',
      'The teacher message at 14:44 proposes ending early',
      'No written confirmation from the learner is attached',
    ],
  },
  {
    reason: 'The parties disagree about a last-minute schedule change.',
    learnerClaim:
      'I was not available at the replacement time and did not receive enough notice.',
    teacherClaim:
      'I sent a schedule-change request the day before and believed it had been accepted.',
    learnerEvidence: [
      'Original booking: Tuesday at 16:00',
      'The platform message thread has no learner acceptance of a new time',
      'The learner joined the original room at 16:00',
    ],
    teacherEvidence: [
      'A schedule-change message was sent on Monday at 18:20',
      'The teacher joined the replacement room on Tuesday at 17:00',
      'No confirmation receipt is present',
    ],
  },
  {
    reason: 'The learner says the agreed lesson materials were not provided.',
    learnerClaim:
      'The lesson was booked to review a specific design brief, but the promised source files were missing.',
    teacherClaim:
      'I shared the reference links during the session and explained that the editable files were not part of the offer.',
    learnerEvidence: [
      'The lesson request asks for editable design examples',
      'The shared-folder audit contains no editable file',
      'The learner received two read-only reference links',
    ],
    teacherEvidence: [
      'The offer description promises guided review, not source-file delivery',
      'The teacher shared two reference links at 11:12',
      'The session notes record a guided review of the brief',
    ],
  },
  {
    reason:
      'The parties report different effects from repeated audio interruptions.',
    learnerClaim:
      'Audio dropped several times and we could not complete the planned speaking practice.',
    teacherClaim:
      'The audio issue affected a short part of the call; most of the lesson was completed.',
    learnerEvidence: [
      'Call quality report lists four audio interruptions',
      'The learner notes that 18 minutes of a 60-minute session were affected',
      'The lesson plan has two unfinished speaking exercises',
    ],
    teacherEvidence: [
      'The teacher call log shows 52 connected minutes',
      'A text-chat fallback was used for part of the session',
      'One of the three planned exercises is marked incomplete',
    ],
  },
  {
    reason:
      'The learner says the delivered lesson did not match the advertised topic.',
    learnerClaim:
      'I booked React hooks practice but most of the session covered general HTML.',
    teacherClaim:
      'We reviewed the learner’s prerequisites before moving into the requested React topic.',
    learnerEvidence: [
      'Booking description requests useEffect and state practice',
      'Shared notes contain introductory HTML examples',
      'The learner asks to return to React at 15:32',
    ],
    teacherEvidence: [
      'The intake form lists limited JavaScript experience',
      'The session outline begins with a short prerequisite review',
      'The notes include a React hooks exercise in the final section',
    ],
  },
  {
    reason: 'A cancellation and the associated balance release are disputed.',
    learnerClaim:
      'I cancelled before the stated notice deadline but the lesson balance remained held.',
    teacherClaim:
      'The cancellation arrived after the agreed deadline, so I prepared for the session.',
    learnerEvidence: [
      'Booking policy shown at checkout: cancel at least 12 hours ahead',
      'Cancellation request timestamp: 14 hours before the lesson',
      'The wallet timeline shows the hold was not released immediately',
    ],
    teacherEvidence: [
      'The teacher calendar shows preparation completed the previous evening',
      'The teacher message confirms receipt of the cancellation',
      'No separate cancellation-fee agreement is attached',
    ],
  },
  {
    reason:
      'The learner reports that the promised SQL practice file was incomplete.',
    learnerClaim:
      'The supplied dataset had missing columns and did not support the agreed joins exercise.',
    teacherClaim:
      'The dataset was intentionally small for a first lesson and included enough rows for the exercise.',
    learnerEvidence: [
      'The lesson request names joins and grouping as the target topics',
      'The supplied CSV has no customer identifier column',
      'The shared query notes show the joins exercise was not completed',
    ],
    teacherEvidence: [
      'The teacher supplied a 20-row sample CSV before the session',
      'The outline includes a simpler filtering exercise as a fallback',
      'The learner completed the filtering exercise',
    ],
  },
  {
    reason:
      'The learner questions whether the full balance was held for the booked lesson.',
    learnerClaim:
      'The wallet history appears to show a hold larger than the rate displayed when I booked.',
    teacherClaim:
      'I used the hourly rate shown in the accepted offer and did not request an extra payment.',
    learnerEvidence: [
      'Accepted offer snapshot shows 700 SYP per hour',
      'Lesson duration is one hour',
      'The hold record lists 700 SYP and no additional lesson hold',
    ],
    teacherEvidence: [
      'The accepted offer and lesson rate snapshot both show 700 SYP',
      'No second hold is linked to this lesson',
      'The payment history contains no separate charge request',
    ],
  },
  {
    reason:
      'The learner says a programming exercise was left without feedback.',
    learnerClaim:
      'I submitted the agreed Python exercise, but the session ended before we reviewed the result.',
    teacherClaim:
      'The submitted file arrived after the lesson and was not available during the booked time.',
    learnerEvidence: [
      'The learner upload timestamp is 09:48, before the 10:00 lesson',
      'The exercise file contains the requested list-processing task',
      'No review comments are recorded in the shared notes',
    ],
    teacherEvidence: [
      'The teacher workspace log shows the file became visible at 10:06',
      'The planned session was 10:00 to 11:00',
      'The teacher offered a follow-up review in the message thread',
    ],
  },
  {
    reason:
      'The parties dispute the amount of time spent on a mathematics lesson.',
    learnerClaim:
      'The session ended before the booked 60 minutes were complete.',
    teacherClaim:
      'The learner left after the material was covered, and I remained available in the room.',
    learnerEvidence: [
      'Booking confirmation: 60 minutes',
      'Learner device log: disconnected after 39 minutes',
      'The final planned problem is not marked complete',
    ],
    teacherEvidence: [
      'Room log shows the teacher remained connected for 59 minutes',
      'A message asks the learner to rejoin after disconnecting',
      'No response was received before the room closed',
    ],
  },
  {
    reason:
      'The learner and teacher have different records for the lesson date.',
    learnerClaim:
      'My calendar showed Thursday, and I joined then; the teacher expected Friday.',
    teacherClaim: 'The accepted request and my calendar both showed Friday.',
    learnerEvidence: [
      'The learner calendar export lists Thursday at 13:00',
      'A notification preview also shows Thursday',
      'The learner joined the lesson room on Thursday',
    ],
    teacherEvidence: [
      'The accepted request detail lists Friday at 13:00',
      'The teacher calendar contains the Friday appointment',
      'No schedule-edit audit event is recorded',
    ],
  },
  {
    reason:
      'The learner reports that the lesson communication became unprofessional.',
    learnerClaim:
      'The session included repeated interruptions and dismissive comments about my questions.',
    teacherClaim:
      'I redirected the discussion to the lesson plan and did not intend to dismiss the questions.',
    learnerEvidence: [
      'The session notes show three questions were deferred',
      'A follow-up message asks for a more structured explanation',
      'The learner requested that the remaining time be cancelled',
    ],
    teacherEvidence: [
      'The lesson outline lists the planned topics and timing',
      'The teacher sent a follow-up summary with references',
      'No recording or independent session transcript is available',
    ],
  },
  {
    reason:
      'The learner reports repeated missed appointments after rescheduling.',
    learnerClaim:
      'Two replacement appointments were agreed, but neither resulted in a completed lesson.',
    teacherClaim:
      'I joined both replacement rooms and received no confirmation that the learner was present.',
    learnerEvidence: [
      'Message thread records two mutually acknowledged replacement times',
      'Learner device logs show a room join on the second date',
      'Neither date has a completed attendance record',
    ],
    teacherEvidence: [
      'Teacher calendar records both replacement appointments',
      'Teacher device logs show joins on both dates',
      'The first date has no learner join event',
    ],
  },
  {
    reason:
      'The learner says a lesson stopped before the agreed portfolio review was complete.',
    learnerClaim:
      'Only one of four portfolio pieces was reviewed before the teacher ended the call.',
    teacherClaim:
      'The submitted portfolio arrived shortly before the session, so only one piece could be prepared for review.',
    learnerEvidence: [
      'The booking requests review of four portfolio pieces',
      'Upload history shows all four files were submitted the previous day',
      'Session notes contain feedback on one piece',
    ],
    teacherEvidence: [
      'The teacher message confirms receiving the portfolio the evening before',
      'The review worksheet has one completed section',
      'A follow-up session was offered but not scheduled',
    ],
  },
];

const experienceLevels = [
  ExperienceLevel.Beginner,
  ExperienceLevel.Intermediate,
  ExperienceLevel.Advanced,
  ExperienceLevel.Expert,
];

function daysAgo(days: number, hour = 12): Date {
  const date = new Date(seedStartedAt.getTime() - days * dayInMilliseconds);
  date.setUTCHours(hour, 0, 0, 0);
  return date;
}

function daysFromNow(days: number, hour = 12): Date {
  const date = new Date(seedStartedAt.getTime() + days * dayInMilliseconds);
  date.setUTCHours(hour, 0, 0, 0);
  return date;
}

function money(amount: number): string {
  return amount.toFixed(2);
}

function lessonAmount(lesson: Lesson): string {
  return money(
    Number(lesson.hourlyRateSnapshot) * Number(lesson.durationHours),
  );
}

function centsToMoney(cents: number): string {
  return money(cents / 100);
}

async function ensure<T extends ObjectLiteral>(
  repository: Repository<T>,
  where: FindOptionsWhere<T>,
  values: DeepPartial<T>,
): Promise<T> {
  const existing = await repository.findOne({ where });
  if (existing) {
    repository.merge(existing, values);
    return repository.save(existing);
  }
  return repository.save(repository.create(values));
}

function requireSeedPassword(): string {
  const password = process.env.SKILLS_HUB_SEED_PASSWORD;
  if (!password || password.length < 8 || password.length > 72) {
    throw new Error(
      'Set SKILLS_HUB_SEED_PASSWORD to a password between 8 and 72 characters.',
    );
  }
  return password;
}

function requireItem<T>(items: T[], index: number, label: string): T {
  const item = items[index];
  if (!item) {
    throw new Error(`Missing ${label} at index ${index}.`);
  }
  return item;
}

function makePdf(title: string, lines: string[]): Buffer {
  const sourceLines = [title, '', ...lines].flatMap((line) => {
    const safeLine = line.replace(/[^\x20-\x7e]/g, '?');
    const words = safeLine.split(/\s+/);
    const wrapped: string[] = [];
    let current = '';

    for (const word of words) {
      if (!word) continue;
      const candidate = current ? `${current} ${word}` : word;
      if (candidate.length > 88 && current) {
        wrapped.push(current);
        current = word;
      } else {
        current = candidate;
      }
    }

    if (current) wrapped.push(current);
    return wrapped.length > 0 ? wrapped : [''];
  });
  const content = [
    'BT',
    '/F1 10 Tf',
    '50 760 Td',
    ...sourceLines.flatMap((line) => [
      `(${line.replace(/[\\()]/g, '\\$&')}) Tj`,
      '0 -16 Td',
    ]),
    'ET',
  ].join('\n');
  const contentLength = Buffer.byteLength(content, 'ascii');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${contentLength} >>\nstream\n${content}\nendstream`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const [index, object] of objects.entries()) {
    offsets.push(Buffer.byteLength(pdf, 'ascii'));
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  }

  const xrefOffset = Buffer.byteLength(pdf, 'ascii');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets.slice(1)) {
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\n`;
  pdf += `startxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, 'ascii');
}

async function writeEvidenceFile(
  caseNumber: number,
  participant: 'learner' | 'teacher',
  title: string,
  lines: string[],
): Promise<{ fileName: string; fileUrl: string }> {
  const prefix = participant === 'learner' ? '10000000' : '20000000';
  const fileName = `${prefix}-0000-4000-8000-${String(caseNumber).padStart(12, '0')}.pdf`;
  const directory = join(process.cwd(), 'Files');
  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, fileName), makePdf(title, lines));
  return { fileName, fileUrl: `/Files/${fileName}` };
}

async function seed(manager: EntityManager): Promise<void> {
  const governorateRepository = manager.getRepository(Governorate);
  const governorates = await Promise.all(
    governorateNames.map((name) =>
      ensure(governorateRepository, { name }, { name }),
    ),
  );
  const languageRepository = manager.getRepository(Language);
  const languages = await Promise.all(
    languageNames.map((name) => ensure(languageRepository, { name }, { name })),
  );
  const skillRepository = manager.getRepository(Skill);
  const skills = await Promise.all(
    skillDefinitions.map((definition) =>
      ensure(
        skillRepository,
        { name: definition.name },
        { ...definition, isActive: true },
      ),
    ),
  );
  const badgeRepository = manager.getRepository(Badge);
  const badges = await Promise.all(
    badgeDefinitions.map((definition) =>
      ensure(
        badgeRepository,
        { name: definition.name },
        { ...definition, iconUrl: null, isActive: true },
      ),
    ),
  );

  const settingRepository = manager.getRepository(Setting);
  for (const setting of [
    {
      key: 'Gifting_Hours_For_First_Time',
      value: '10',
      description: 'Signup wallet bonus',
    },
    { key: 'Currency', value: 'SYP', description: 'Wallet currency' },
    {
      key: 'SmokeTest_Mode',
      value: 'true',
      description: 'Development seed fixture',
    },
  ]) {
    await ensure(settingRepository, { key: setting.key }, setting);
  }

  const userRepository = manager.getRepository(User);
  const hashedPassword = await bcrypt.hash(requireSeedPassword(), 12);
  const admin = await ensure(
    userRepository,
    { phoneNumber: seedAdminPhone },
    {
      phoneNumber: seedAdminPhone,
      fullName: 'Skills Hub Admin',
      passwordHash: hashedPassword,
      profileImage: null,
      bio: 'Skills Hub administrator and community moderator.',
      address: null,
      userStatus: UserStatus.Active,
      deletedAt: null,
      createdAt: daysAgo(365),
      updatedAt: null,
      isAdmin: true,
      governorate: requireItem(governorates, 0, 'admin governorate'),
    },
  );
  const demoUsers: User[] = [];
  const demoUserAges: number[] = [];

  for (let index = 0; index < 99; index += 1) {
    const phoneNumber = `963900000${String(index + 1).padStart(2, '0')}`;
    if (phoneNumber === seedAdminPhone) {
      throw new Error(
        'SKILLS_HUB_ADMIN_PHONE must not match a demo user phone number.',
      );
    }
    const ageDays =
      index < 40
        ? (index * 7) % 29
        : index < 65
          ? 30 + (((index - 40) * 11) % 30)
          : 60 + (((index - 65) * 17) % 301);
    const user = await ensure(
      userRepository,
      { phoneNumber },
      {
        phoneNumber,
        fullName: `${requireItem(firstNames, index % firstNames.length, 'first name')} ${requireItem(lastNames, Math.floor(index / firstNames.length), 'last name')}`,
        passwordHash: hashedPassword,
        profileImage: null,
        bio: 'Community member sharing practical skills and learning from others.',
        address: `Neighborhood ${((index * 3) % 18) + 1}`,
        userStatus:
          index === 96
            ? UserStatus.Suspended
            : index >= 97
              ? UserStatus.Banned
              : UserStatus.Active,
        deletedAt: null,
        createdAt: daysAgo(ageDays),
        updatedAt: null,
        isAdmin: false,
        governorate: requireItem(
          governorates,
          index % governorates.length,
          'user governorate',
        ),
      },
    );
    demoUsers.push(user);
    demoUserAges.push(ageDays);
  }
  const users = [admin, ...demoUsers];

  const userSkillRepository = manager.getRepository(UserSkill);
  for (const [index, user] of users.entries()) {
    const seekSkill = requireItem(skills, index % skills.length, 'seek skill');
    const offerSkill = requireItem(
      skills,
      (index + 7) % skills.length,
      'offer skill',
    );
    const experienceLevel = requireItem(
      experienceLevels,
      index % experienceLevels.length,
      'experience level',
    );
    const ageDays = index === 0 ? 365 : demoUserAges[index - 1];
    for (const [skill, skillType, hourlyRate, description] of [
      [
        seekSkill,
        SkillType.SEEK,
        null,
        `Looking for guided practice in ${seekSkill.name}.`,
      ],
      [
        offerSkill,
        SkillType.OFFER,
        money(500 + (index % 12) * 100),
        `Offering practical ${offerSkill.name} lessons with a tailored learning plan.`,
      ],
    ] as const) {
      await ensure(
        userSkillRepository,
        {
          user: { id: user.id },
          skill: { id: skill.id },
          skillType,
        },
        {
          user,
          skill,
          skillType,
          experienceLevel,
          hourlyRate,
          description,
          createdAt: daysAgo(Math.max(0, ageDays - 15)),
        },
      );
    }
  }

  const userLanguageRepository = manager.getRepository(UserLanguage);
  for (const [index, user] of users.entries()) {
    const languageIndexes = [
      index % languages.length,
      (index + 1) % languages.length,
      ...(index % 3 === 0 ? [(index + 2) % languages.length] : []),
    ];
    for (const languageIndex of new Set(languageIndexes)) {
      const language = requireItem(languages, languageIndex, 'language');
      await ensure(
        userLanguageRepository,
        { user: { id: user.id }, language: { id: language.id } },
        { user, language },
      );
    }
  }

  const socialLinkRepository = manager.getRepository(UserSocialLink);
  const socialPlatforms = [
    'LinkedIn',
    'GitHub',
    'Portfolio',
    'Behance',
    'Instagram',
  ];
  for (const [index, user] of users.entries()) {
    const platform = requireItem(
      socialPlatforms,
      index % socialPlatforms.length,
      'social platform',
    );
    const ageDays = index === 0 ? 365 : demoUserAges[index - 1];
    await ensure(
      socialLinkRepository,
      { user: { id: user.id }, platform },
      {
        user,
        platform,
        url: `https://example.com/skills-hub/${user.phoneNumber}`,
        createdAt: daysAgo(Math.max(0, ageDays - 20)),
      },
    );
  }

  const userBadgeRepository = manager.getRepository(UserBadge);
  for (const [index, user] of users.entries()) {
    const firstBadge = requireItem(badges, index % badges.length, 'badge');
    const ageDays = index === 0 ? 365 : demoUserAges[index - 1];
    await ensure(
      userBadgeRepository,
      { user: { id: user.id }, badge: { id: firstBadge.id } },
      {
        user,
        badge: firstBadge,
        awardedBy: admin,
        awardedAt: daysAgo(Math.max(0, ageDays - 35)),
        revokedBy: null,
        revokedAt: null,
      },
    );
    if (index % 5 === 0) {
      const secondBadge = requireItem(
        badges,
        (index + 1) % badges.length,
        'second badge',
      );
      await ensure(
        userBadgeRepository,
        { user: { id: user.id }, badge: { id: secondBadge.id } },
        {
          user,
          badge: secondBadge,
          awardedBy: admin,
          awardedAt: daysAgo(Math.max(0, ageDays - 12)),
          revokedBy: null,
          revokedAt: null,
        },
      );
    }
  }
  const revokedBadgeUser = requireItem(demoUsers, 1, 'revoked badge user');
  const revokedBadge = requireItem(
    badges,
    (1 + 2) % badges.length,
    'revoked badge',
  );
  await ensure(
    userBadgeRepository,
    { user: { id: revokedBadgeUser.id }, badge: { id: revokedBadge.id } },
    {
      user: revokedBadgeUser,
      badge: revokedBadge,
      awardedBy: admin,
      awardedAt: daysAgo(180),
      revokedBy: admin,
      revokedAt: daysAgo(45),
    },
  );

  const warningRepository = manager.getRepository(UserWarning);
  for (let index = 0; index < 15; index += 1) {
    const user = requireItem(demoUsers, 4 + index * 6, 'warning recipient');
    const warningType = ((index % 5) + 1) as WarningType;
    const createdAt = daysAgo(260 - index * 13);
    const reason = [
      'Repeated late cancellation after confirming a lesson.',
      'Unclear or incomplete information in a public skill offer.',
      'Missed a confirmed lesson without notifying the other participant.',
      'A profile detail was reported and required moderator review.',
      'A communication concern was reviewed by the community team.',
    ][index % 5];
    await ensure(
      warningRepository,
      { user: { id: user.id }, reason },
      {
        warningType,
        reason,
        notes: `Moderator follow-up recorded on ${createdAt.toISOString().slice(0, 10)}; the user was informed of the community guidelines.`,
        user,
        admin,
        createdAt,
      },
    );
  }

  const skillRequestRepository = manager.getRepository(SkillRequest);
  const skillRequestStatuses = [
    ...Array.from({ length: 7 }, () => SkillRequestStatus.Pending),
    ...Array.from({ length: 5 }, () => SkillRequestStatus.Approved),
    ...Array.from({ length: 4 }, () => SkillRequestStatus.Rejected),
  ];
  for (const [index, definition] of skillRequestDefinitions.entries()) {
    const user = requireItem(
      demoUsers,
      (index * 7 + 3) % demoUsers.length,
      'skill request user',
    );
    const status = requireItem(
      skillRequestStatuses,
      index,
      'skill request status',
    );
    const createdAt = daysAgo(330 - index * 17);
    const reviewed = status !== SkillRequestStatus.Pending;
    const reviewedAt = reviewed ? daysAgo(Math.max(0, 325 - index * 17)) : null;
    await ensure(
      skillRequestRepository,
      { user: { id: user.id }, name: definition.name },
      {
        user,
        name: definition.name,
        description: definition.description,
        type: definition.type,
        experienceLevel: experienceLevels[index % experienceLevels.length],
        hourlyRate:
          definition.type === SkillType.OFFER ? money(700 + index * 50) : null,
        status,
        reviewedByAdmin: reviewed ? admin : null,
        adminNotes: reviewed
          ? status === SkillRequestStatus.Approved
            ? 'Approved after reviewing the proposed scope and community fit.'
            : 'Returned with feedback; please refine the scope before resubmitting.'
          : null,
        createdAt,
        reviewedAt,
      },
    );
  }

  const connectRequestRepository = manager.getRepository(ConnectRequest);
  const connectRequestDefinitions: Array<{
    message: string;
    learner: User;
    teacher: User;
    status: ConnectRequestStatus;
    createdAt: Date;
  }> = [];
  for (let index = 0; index < disputeEvidenceCases.length; index += 1) {
    const learner = requireItem(
      demoUsers,
      (index * 3) % demoUsers.length,
      'dispute learner',
    );
    const teacher = requireItem(
      demoUsers,
      (index * 3 + 1 + (index % 40)) % demoUsers.length,
      'dispute teacher',
    );
    connectRequestDefinitions.push({
      message: `Seed dispute lesson request ${String(index + 1).padStart(2, '0')}`,
      learner,
      teacher,
      status: ConnectRequestStatus.InProgress,
      createdAt: daysAgo(247 - index * 6),
    });
  }
  const generalConnectStatuses = [
    ...Array.from({ length: 10 }, () => ConnectRequestStatus.Pending),
    ...Array.from({ length: 10 }, () => ConnectRequestStatus.Accepted),
    ...Array.from({ length: 8 }, () => ConnectRequestStatus.Rejected),
    ...Array.from({ length: 6 }, () => ConnectRequestStatus.Cancelled),
    ...Array.from({ length: 5 }, () => ConnectRequestStatus.Expired),
    ...Array.from({ length: 5 }, () => ConnectRequestStatus.InProgress),
    ...Array.from({ length: 12 }, () => ConnectRequestStatus.Completed),
  ];
  for (const [index, status] of generalConnectStatuses.entries()) {
    const learnerIndex = (index * 11 + 5) % demoUsers.length;
    const learner = requireItem(demoUsers, learnerIndex, 'request learner');
    const teacher = requireItem(
      demoUsers,
      (learnerIndex + 1 + (index % 60)) % demoUsers.length,
      'request teacher',
    );
    connectRequestDefinitions.push({
      message: `Seed community request ${String(index + 1).padStart(2, '0')}: ${ConnectRequestStatus[status]}`,
      learner,
      teacher,
      status,
      createdAt: daysAgo(340 - ((index * 19) % 330)),
    });
  }

  const connectRequests: ConnectRequest[] = [];
  for (const definition of connectRequestDefinitions) {
    connectRequests.push(
      await ensure(
        connectRequestRepository,
        { message: definition.message },
        definition,
      ),
    );
  }
  const disputeConnectRequests = connectRequests.slice(
    0,
    disputeEvidenceCases.length,
  );

  const paymentRepository = manager.getRepository(Payment);
  const transactionRepository = manager.getRepository(BalanceTransaction);
  const saveTransaction = async (fixture: {
    user: User;
    amount: string;
    type: TransactionType;
    description: string;
    createdAt: Date;
    payment?: Payment | null;
    lesson?: Lesson | null;
    balanceHold?: BalanceHold | null;
  }): Promise<BalanceTransaction> =>
    ensure(
      transactionRepository,
      { user: { id: fixture.user.id }, description: fixture.description },
      {
        ...fixture,
        payment: fixture.payment ?? null,
        lesson: fixture.lesson ?? null,
        balanceHold: fixture.balanceHold ?? null,
      },
    );

  for (const [index, user] of users.entries()) {
    const ageDays = index === 0 ? 365 : demoUserAges[index - 1];
    const purchasedBalance = money(25000 + (index % 8) * 2500);
    const payment = await ensure(
      paymentRepository,
      { user: { id: user.id }, addedByUser: { id: admin.id } },
      {
        user,
        addedByUser: admin,
        amount: purchasedBalance,
        purchasedBalance,
        createdAt: daysAgo(Math.max(0, ageDays - 3)),
      },
    );
    await saveTransaction({
      user,
      amount: purchasedBalance,
      type: TransactionType.Purchase,
      description: `Seed wallet purchase for ${user.phoneNumber}`,
      payment,
      createdAt: payment.createdAt,
    });
    await saveTransaction({
      user,
      amount: money(250 + (index % 4) * 50),
      type: TransactionType.SignupBonus,
      description: `Seed signup bonus for ${user.phoneNumber}`,
      createdAt: daysAgo(Math.max(0, ageDays - 1)),
    });
    if (index % 20 === 0) {
      await saveTransaction({
        user,
        amount: '-25.00',
        type: TransactionType.AdminAdjustment,
        description: `Seed wallet adjustment for ${user.phoneNumber}`,
        createdAt: daysAgo(Math.max(0, ageDays - 5)),
      });
    }
  }

  const lessonRepository = manager.getRepository(Lesson);
  const holdRepository = manager.getRepository(BalanceHold);
  const lessonFixtures: Array<{
    status: LessonStatus;
    lesson: Lesson;
    connectRequest: ConnectRequest;
    ageDays: number;
  }> = [];
  const normalLessonStatuses = [
    LessonStatus.Pending,
    LessonStatus.Confirmed,
    LessonStatus.Confirmed,
    LessonStatus.Confirmed,
    ...Array.from({ length: 10 }, () => LessonStatus.Completed),
    LessonStatus.Cancelled,
    LessonStatus.Cancelled,
  ];

  for (const [index, status] of normalLessonStatuses.entries()) {
    const learner = requireItem(
      demoUsers,
      (index * 5 + 2) % demoUsers.length,
      'lesson learner',
    );
    const teacher = requireItem(
      demoUsers,
      (index * 5 + 2 + 1 + index) % demoUsers.length,
      'lesson teacher',
    );
    const completedIndex = index - 4;
    const ageDays =
      status === LessonStatus.Completed
        ? completedIndex < 7
          ? 4 + completedIndex * 3
          : 35 + (completedIndex - 7) * 7
        : status === LessonStatus.Pending
          ? 22
          : status === LessonStatus.Confirmed
            ? 10 + (index - 1) * 4
            : 50 + (index - 14) * 10;
    const connectRequest = await ensure(
      connectRequestRepository,
      {
        message: `Seed lesson connection ${String(index + 1).padStart(2, '0')}`,
      },
      {
        learner,
        teacher,
        message: `Seed lesson connection ${String(index + 1).padStart(2, '0')}`,
        status:
          status === LessonStatus.Pending
            ? ConnectRequestStatus.Accepted
            : status === LessonStatus.Completed
              ? ConnectRequestStatus.Completed
              : status === LessonStatus.Cancelled
                ? ConnectRequestStatus.Cancelled
                : ConnectRequestStatus.InProgress,
        createdAt: daysAgo(ageDays + 5),
      },
    );
    const lessonDate =
      status === LessonStatus.Pending || status === LessonStatus.Confirmed
        ? daysFromNow(3 + index * 2, 10 + (index % 7))
        : daysAgo(Math.max(0, ageDays - 2), 10 + (index % 7));
    const confirmedAt =
      status === LessonStatus.Completed
        ? daysAgo(Math.max(0, ageDays - 3), 9 + (index % 7))
        : null;
    const skill = requireItem(
      skills,
      (index * 3 + 5) % skills.length,
      'lesson skill',
    );
    const hourlyRate = money(500 + (index % 8) * 100);
    const lesson = await ensure(
      lessonRepository,
      { connectRequest: { id: connectRequest.id } },
      {
        connectRequest,
        skill,
        lessonDate,
        durationHours: index % 4 === 0 ? '1.50' : '1.00',
        hourlyRateSnapshot: hourlyRate,
        status,
        acceptedAt:
          status === LessonStatus.Pending
            ? null
            : daysAgo(Math.max(0, ageDays - 1)),
        learnerConfirmedAt: confirmedAt,
        teacherConfirmedAt: confirmedAt
          ? new Date(confirmedAt.getTime() + 5 * 60 * 1000)
          : null,
        createdAt: daysAgo(ageDays),
      },
    );
    lessonFixtures.push({ status, lesson, connectRequest, ageDays });
  }

  for (const fixture of lessonFixtures) {
    let holdStatus: BalanceHoldStatus | undefined;
    if (fixture.status === LessonStatus.Confirmed) {
      holdStatus = BalanceHoldStatus.Active;
    } else if (fixture.status === LessonStatus.Completed) {
      holdStatus = BalanceHoldStatus.Consumed;
    } else if (fixture.status === LessonStatus.Cancelled) {
      holdStatus = BalanceHoldStatus.Released;
    }
    if (holdStatus === undefined) continue;

    const holdCreatedAt = daysAgo(Math.max(0, fixture.ageDays - 1));
    const releasedAt =
      holdStatus === BalanceHoldStatus.Released
        ? daysAgo(Math.max(0, fixture.ageDays - 3))
        : null;
    const consumedAt =
      holdStatus === BalanceHoldStatus.Consumed
        ? daysAgo(Math.max(0, fixture.ageDays - 3))
        : null;
    const amount = lessonAmount(fixture.lesson);
    const balanceHold = await ensure(
      holdRepository,
      { lesson: { id: fixture.lesson.id } },
      {
        lesson: fixture.lesson,
        user: fixture.connectRequest.learner,
        amount,
        status: holdStatus,
        createdAt: holdCreatedAt,
        releasedAt,
        consumedAt,
      },
    );
    await saveTransaction({
      user: fixture.connectRequest.learner,
      amount,
      type: TransactionType.Hold,
      description: `Seed lesson hold for lesson ${fixture.lesson.id}`,
      lesson: fixture.lesson,
      balanceHold,
      createdAt: holdCreatedAt,
    });
    if (holdStatus === BalanceHoldStatus.Released) {
      if (!releasedAt) {
        throw new Error(
          `Missing release timestamp for lesson ${fixture.lesson.id}.`,
        );
      }
      await saveTransaction({
        user: fixture.connectRequest.learner,
        amount,
        type: TransactionType.Release,
        description: `Seed released lesson hold for lesson ${fixture.lesson.id}`,
        lesson: fixture.lesson,
        balanceHold,
        createdAt: releasedAt,
      });
    } else if (holdStatus === BalanceHoldStatus.Consumed) {
      if (!consumedAt) {
        throw new Error(
          `Missing consumption timestamp for lesson ${fixture.lesson.id}.`,
        );
      }
      await saveTransaction({
        user: fixture.connectRequest.teacher,
        amount,
        type: TransactionType.LessonEarn,
        description: `Seed lesson earnings for lesson ${fixture.lesson.id}`,
        lesson: fixture.lesson,
        balanceHold,
        createdAt: consumedAt,
      });
    }
  }

  const reviewRepository = manager.getRepository(Review);
  const completedLessons = lessonFixtures.filter(
    (fixture) => fixture.status === LessonStatus.Completed,
  );
  for (const [index, fixture] of completedLessons.entries()) {
    for (const [reviewer, reviewed, rating] of [
      [fixture.connectRequest.learner, fixture.connectRequest.teacher, 5],
      [fixture.connectRequest.teacher, fixture.connectRequest.learner, 4],
    ] as const) {
      await ensure(
        reviewRepository,
        {
          lesson: { id: fixture.lesson.id },
          reviewer: { id: reviewer.id },
        },
        {
          lesson: fixture.lesson,
          reviewer,
          reviewed,
          rating: rating - (index % 3 === 0 ? 1 : 0),
          comment:
            reviewer.id === fixture.connectRequest.learner.id
              ? 'Clear explanations and useful practice throughout the lesson.'
              : 'Prepared learner who followed up on the lesson exercises.',
          createdAt: daysAgo(Math.max(0, fixture.ageDays - 4)),
        },
      );
    }
  }

  const disputeRepository = manager.getRepository(Dispute);
  const submissionRepository = manager.getRepository(DisputeSubmission);
  const evidenceRepository = manager.getRepository(DisputeEvidence);
  for (const [index, disputeCase] of disputeEvidenceCases.entries()) {
    const connectRequest = requireItem(
      disputeConnectRequests,
      index,
      'dispute connection',
    );
    const ageDays = 230 - index * 6;
    const lessonDate = daysAgo(ageDays + 8, 10 + (index % 7));
    const lesson = await ensure(
      lessonRepository,
      { connectRequest: { id: connectRequest.id } },
      {
        connectRequest,
        skill: requireItem(
          skills,
          (index * 4 + 8) % skills.length,
          'dispute skill',
        ),
        lessonDate,
        durationHours: index % 4 === 0 ? '1.50' : '1.00',
        hourlyRateSnapshot: money(600 + (index % 6) * 100),
        status: LessonStatus.Disputed,
        acceptedAt: daysAgo(ageDays + 10),
        learnerConfirmedAt: null,
        teacherConfirmedAt: null,
        createdAt: daysAgo(ageDays + 12),
      },
    );
    const disputeCreatedAt = daysAgo(ageDays);
    const resolvedAt = daysAgo(ageDays - 8);
    const resolutionIndex = index % 3;
    const decision =
      resolutionIndex === 0
        ? DisputeDecision.Learner
        : resolutionIndex === 1
          ? DisputeDecision.Teacher
          : DisputeDecision.Shared;
    const amount = lessonAmount(lesson);
    const heldCents = Math.round(Number(amount) * 100);
    const teacherCents =
      decision === DisputeDecision.Teacher
        ? heldCents
        : decision === DisputeDecision.Shared
          ? Math.floor((heldCents * 60) / 100)
          : 0;
    const learnerCents = heldCents - teacherCents;
    const adminDecision =
      decision === DisputeDecision.Shared
        ? `Shared; teacher=${centsToMoney(teacherCents)} SYP; learner=${centsToMoney(learnerCents)} SYP`
        : decision;
    const dispute = await ensure(
      disputeRepository,
      {
        lesson: { id: lesson.id },
        reason: disputeCase.reason,
      },
      {
        lesson,
        openedByUser:
          index % 2 === 0 ? connectRequest.learner : connectRequest.teacher,
        reason: disputeCase.reason,
        status: DisputeStatus.Resolved,
        adminDecision,
        aiPriority: null,
        aiPriorityReason: null,
        aiPriorityUpdatedAt: null,
        resolvedByAdmin: admin,
        resolvedAt,
        createdAt: disputeCreatedAt,
      },
    );

    const submissionTimestamp = daysAgo(ageDays - 2);
    await ensure(
      submissionRepository,
      {
        dispute: { id: dispute.id },
        submittedByUser: { id: connectRequest.learner.id },
      },
      {
        dispute,
        submittedByUser: connectRequest.learner,
        description: disputeCase.learnerClaim,
        createdAt: submissionTimestamp,
      },
    );
    await ensure(
      submissionRepository,
      {
        dispute: { id: dispute.id },
        submittedByUser: { id: connectRequest.teacher.id },
      },
      {
        dispute,
        submittedByUser: connectRequest.teacher,
        description: disputeCase.teacherClaim,
        createdAt: daysAgo(ageDays - 1),
      },
    );

    const learnerEvidence = await writeEvidenceFile(
      index + 1,
      'learner',
      `Dispute ${String(index + 1).padStart(2, '0')} - Learner evidence`,
      [
        `Reference: dispute ${String(index + 1).padStart(2, '0')}`,
        `Recorded: ${submissionTimestamp.toISOString()}`,
        ...disputeCase.learnerEvidence,
        'Source: synthetic Skills Hub demonstration record.',
      ],
    );
    const teacherEvidence = await writeEvidenceFile(
      index + 1,
      'teacher',
      `Dispute ${String(index + 1).padStart(2, '0')} - Teacher evidence`,
      [
        `Reference: dispute ${String(index + 1).padStart(2, '0')}`,
        `Recorded: ${daysAgo(ageDays - 1).toISOString()}`,
        ...disputeCase.teacherEvidence,
        'Source: synthetic Skills Hub demonstration record.',
      ],
    );
    for (const [file, submittedByUser] of [
      [learnerEvidence, connectRequest.learner],
      [teacherEvidence, connectRequest.teacher],
    ] as const) {
      await ensure(
        evidenceRepository,
        { dispute: { id: dispute.id }, fileName: file.fileName },
        {
          dispute,
          submittedByUser,
          fileUrl: file.fileUrl,
          fileName: file.fileName,
          createdAt: daysAgo(ageDays - 1),
        },
      );
    }

    const balanceHold = await ensure(
      holdRepository,
      { lesson: { id: lesson.id } },
      {
        lesson,
        user: connectRequest.learner,
        amount,
        status: BalanceHoldStatus.Consumed,
        createdAt: daysAgo(ageDays + 1),
        releasedAt: null,
        consumedAt: resolvedAt,
      },
    );
    await saveTransaction({
      user: connectRequest.learner,
      amount,
      type: TransactionType.Hold,
      description: `Seed dispute hold for dispute ${String(index + 1).padStart(2, '0')}`,
      lesson,
      balanceHold,
      createdAt: daysAgo(ageDays + 1),
    });
    if (teacherCents > 0) {
      await saveTransaction({
        user: connectRequest.teacher,
        amount: centsToMoney(teacherCents),
        type: TransactionType.LessonEarn,
        description: `Seed dispute settlement to teacher for dispute ${String(index + 1).padStart(2, '0')}`,
        lesson,
        balanceHold,
        createdAt: resolvedAt,
      });
    }
    if (learnerCents > 0) {
      await saveTransaction({
        user: connectRequest.learner,
        amount: centsToMoney(learnerCents),
        type: TransactionType.Release,
        description: `Seed dispute settlement to learner for dispute ${String(index + 1).padStart(2, '0')}`,
        lesson,
        balanceHold,
        createdAt: resolvedAt,
      });
    }
  }

  console.info(
    `Seeded ${users.length} users, ${governorates.length} governorates, ${skills.length} skills, ${badges.length} badges, ${languages.length} languages, ${skillRequestDefinitions.length} skill requests, and ${disputeEvidenceCases.length} resolved disputes with participant evidence.`,
  );
  console.info(
    `Seeded ${connectRequests.length + normalLessonStatuses.length} contact requests, ${lessonFixtures.length + disputeEvidenceCases.length} lessons, wallet activity for ${users.length} users, and a teacher contact link for every user. Admin phone: ${seedAdminPhone}`,
  );
  console.info(
    `API smoke accounts: admin=${seedAdminPhone}, teacher=${requireItem(demoUsers, 0, 'teacher account').phoneNumber}, learner=${requireItem(demoUsers, 1, 'learner account').phoneNumber}.`,
  );
}

async function main(): Promise<void> {
  const app = await NestFactory.createApplicationContext(AppModule);
  try {
    requireSeedPassword();
    seedAdminPhone = process.env.SKILLS_HUB_ADMIN_PHONE || '96390000000';
    const dataSource = app.get(DataSource);
    if (process.argv.includes('--sync-schema')) {
      const tables: unknown[] = await dataSource.query('SHOW TABLES');
      if (tables.length > 0) {
        throw new Error(
          'Refusing --sync-schema because the database already contains tables. Use an empty development database.',
        );
      }
      await dataSource.synchronize();
      console.info('Created database tables from TypeORM entities.');
    }
    await dataSource.transaction(seed);
  } finally {
    await app.close();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
