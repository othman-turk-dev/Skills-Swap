# Skills Swap – Skill Exchange Platform

A skill exchange platform built using **NestJS, TypeScript, and MySQL**, designed to connect people who want to learn new skills with people who can teach them.

The platform allows users to exchange skills through structured learning sessions, using a balance-based system to manage lesson payments, reservations, and earnings.

## Overview

Skills Swap is a collaborative project developed by a team, with backend and frontend development handled separately.

I am responsible for the backend development, focusing on business logic, database design, transactional integrity, authentication, authorization, and implementing the platform's core workflows.

For cloning, environment setup, creating the local MySQL database, and running the project, see [How to download and run the project](<./3- How to download/README.md>).

The system manages the complete skill exchange lifecycle, from user registration and skill selection to connecting learners with teachers, scheduling lessons, handling payments, and resolving disputes.

## Core Modules

### 1. Authentication & User Management

- User registration and login using phone number and password.
- JWT-based authentication.
- Role-based access control for administrative operations.
- Multiple roles supported through user skills (Teacher / Learner).
- User account status management (Active / Suspended / Banned).
- Soft deletion for user accounts.
- Profile management, including governorates, languages, and social links.

---

### 2. Skills Management

- Centralized skills catalog.
- Users can define skills they want to learn (SEEK).
- Users can define skills they can teach (OFFER).
- Experience levels for offered skills.
- Hourly rates for teaching skills.
- User-submitted skill requests.
- Administrative review and approval of new skills.

---

### 3. Automatic Teacher Matching & User Discovery

The platform provides two separate ways for learners to discover potential teachers:

**A. Automatic Teacher Suggestions (Home Screen)**

- Automatically generates teacher suggestions based on the learner's requested skills (SEEK).
- Matches the learner's SEEK skills against other users' offered skills (OFFER).
- Displays relevant teacher recommendations directly on the home screen without requiring the learner to perform a search.
- Excludes the current user from their own recommendations.
- Teacher information cards display only the skills that match the learner's requested skills, rather than all the teacher's offered skills.
- Shows relevant skill details, including experience level and hourly rate.

**B. Manual User Search & Filtering**

- A separate section allows learners to search for other users.
- Provides filtering options to help learners find suitable teachers.
- Works independently from the automatic home-screen suggestions.
- Uses the same skill compatibility principle when presenting relevant teaching skills.
- Displays only the skills relevant to the learner's requested skills within teacher information cards.

---

### 4. Connect Requests

- Learners can send connection requests to teachers.
- Teachers can accept or reject requests.
- Learners can cancel pending requests.
- Connection lifecycle management.
- Support for multiple learning sessions between connected users.

---

### 5. Lessons Management

- Teachers can create lesson appointments.
- Learners can accept scheduled lessons.
- Teachers can view their scheduled lessons and their students' lesson schedules.
- Learners can view only their own scheduled lessons.
- Automatic balance reservation upon lesson acceptance.
- Lesson rescheduling and cancellation.
- Completion confirmation from both participants.
- Automatic teacher earnings after lesson completion.
- Prevention of conflicting lesson schedules.
- Lesson reviews and ratings.

---

### 6. Balance & Payments System

- Admin-managed balance packages.
- Balance purchases recorded after external payment confirmation.
- Signup bonus for new users.
- Balance reservation when a lesson is accepted.
- Automatic balance release when a confirmed lesson is cancelled.
- Teacher earnings after successful lesson completion.
- Transaction history for all balance operations.
- Atomic database operations to maintain financial consistency and prevent duplicate transactions.

---

### 7. Disputes Management

- Users can open disputes related to lessons.
- Both parties can submit explanations and supporting evidence.
- Multiple evidence files supported per participant.
- Separate access to each party's submissions.
- Administrative access to complete dispute details.
- Administrative dispute resolution:
  - Refund the learner.
  - Pay the teacher.
  - Split the reserved amount between both parties.

---

### 8. AI-Powered Dispute Prioritization

- AI-assisted prioritization of active disputes.
- Analyzes dispute descriptions, both parties' claims, and submitted evidence.
- Classifies disputes by review priority (Critical / High / Medium / Low).
- Helps administrators identify disputes that need attention first.
- AI only prioritizes disputes; final decisions remain entirely with administrators.

---

### 9. Badges & Warnings

- User badges management.
- Manual badge awarding and revocation by administrators.
- Teaching hours tracking based on completed lessons.
- User warning management.
- Warning types for different types of inappropriate behavior and violations.

---

### 10. Admin Dashboard

- Dashboard summary statistics.
- User growth charts.
- User roles distribution.
- Lesson journey statistics.
- Teachers distribution by governorate.
- Monthly payment volume.
- Pending administrative actions.
- Recent system activities.
- Administrative dispute monitoring and management.

---

## Business Rules

- A user must select at least one skill they want to learn during registration.
- Teaching skills require an experience level and an hourly rate.
- A user can act as both a teacher and a learner.
- Automatic teacher suggestions are generated separately from manual user search.
- Teacher matching is based on the compatibility between the learner's SEEK skills and the teacher's OFFER skills.
- Users cannot be matched with themselves.
- Teacher cards show only the offered skills relevant to the learner's requirements.
- Teachers can view their own scheduled lessons and their students' schedules, while learners can only access their own lessons.
- Connection requests do not reserve balance.
- A lesson's balance is reserved only after the learner accepts the appointment.
- Lesson payments are transferred to the teacher only after both participants confirm completion.
- Only teachers can cancel or reschedule their lessons.
- Cancelled confirmed lessons release the reserved balance to the learner.
- Users cannot spend more than their available balance.
- Financial operations must be handled atomically to prevent inconsistent balances and duplicate transactions.
- Disputes keep the reserved amount on hold until an administrative decision is made.
- AI does not make dispute decisions or perform financial operations.
- Deleted or suspended accounts are restricted according to their account status.

---

## Technologies Used

- TypeScript
- Node.js
- NestJS
- MySQL
- TypeORM
- JWT Authentication
- RESTful APIs
- Google Gemini API
- Multer / File Upload Handling

---

## Architecture

The project follows a modular backend architecture using NestJS:

- **Controllers:** Handle HTTP requests, input validation, and API responses.
- **Services:** Implement business logic and application workflows.
- **Entities:** Represent database tables and relationships.
- **DTOs:** Validate and structure incoming request data.
- **Guards:** Handle authentication and authorization.
- **Repositories:** Manage database access through TypeORM.

The system uses database transactions for critical operations, especially balance reservations, lesson completion, payments, and dispute resolution.

---

## Purpose

This project was developed to practice building a real-world backend system, focusing on:

- Complex relational database design.
- Business logic and workflow management.
- Financial transaction integrity.
- Authentication and authorization.
- RESTful API development.
- File upload and evidence management.
- AI integration into administrative workflows.
- Building maintainable and scalable backend modules.

---

## Demo

Watch the project demo: https://youtu.be/rCCRInH1Hag