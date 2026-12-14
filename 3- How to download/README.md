# Download and Run Skills Swap

## Requirements

- Windows with XAMPP
- Node.js 20 or newer

The project dependencies are included in `Skills Swap Project/node_modules`, so on the same supported Windows/Node.js setup you can run the project without installing them again. If the included dependencies do not work on your machine, run `npm ci` from the project folder.

## 1. Clone the repository

```bash
git clone <repository-url>
cd "1- Skills Swap Project"
```

## 2. Configure environment variables

Open `.env` in the project folder:

- Set `GEMINI_API_KEY` to your own Gemini API key.
- Change `JWT_SECRET` to a unique, long random value. Do not reuse a secret from another project.
- Set `SKILLS_HUB_SEED_PASSWORD` to a password between 8 and 72 characters. This password will be used by every account created by the seed script.
- Optionally set `SKILLS_HUB_ADMIN_PHONE`; it defaults to `96390000000`.

To get a Gemini API key, sign in to [Google AI Studio](https://aistudio.google.com/app/apikey), create an API key, and copy it into `.env`. Keep your key private and do not publish it.

## 3. Create the database in XAMPP

1. Open the XAMPP Control Panel and start **MySQL**.
2. Open **phpMyAdmin**.
3. Create a new, empty database named exactly `skillshub`.

The app connects to MySQL at `localhost:3306` as `root` with an empty password by default. If your XAMPP MySQL credentials differ, update the TypeORM connection settings in `src/app.module.ts`.

## 4. Create the tables and seed test data

Keep `synchronize: false` in `src/app.module.ts`. From the `Skills Swap Project` folder, run this once against the empty `skillshub` database:

```bash
npm run seed -- --sync-schema
```

The seed command creates the tables from the loaded TypeORM entities, then inserts the development fixtures. The `--sync-schema` option refuses to run if the database already contains tables. Do not run this initialization command against a database with data you need to keep.

## 5. Start the API

```bash
npm run start:dev
```

The API listens at `http://localhost:3000`.

## 6. Test with Postman

The seed creates an admin and demo accounts. All seeded accounts use the password set in `SKILLS_HUB_SEED_PASSWORD`:

- Admin: `96390000000` by default (or your `SKILLS_HUB_ADMIN_PHONE` value)
- Teacher: `96390000001`
- Learner: `96390000002`

In Postman, send a JSON `POST` request to `http://localhost:3000/auth/login`:

```json
{
  "PhoneNumber": "96390000000",
  "Password": "the value of SKILLS_HUB_SEED_PASSWORD"
}
```

Copy `accessToken` from the response. To test an authenticated endpoint, send `GET http://localhost:3000/auth/me` with an `Authorization: Bearer <accessToken>` header.