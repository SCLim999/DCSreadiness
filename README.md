# ViTrox College · DCS Suitability & Readiness System

Web app for the **Diploma in Computer Science (DCS)** programme. It covers two things:

1. **Applicant suitability**: before enrolment, an applicant fills in a portal and is screened by a counsellor, then evaluated by the DCS leader.
2. **Student competency**: after enrolment, each student is assessed every semester on the same six dimensions, and students at risk are flagged.

The interface is bilingual (English / 中文).

## Scoring framework

Every assessment scores six dimensions. The maximum score of each dimension is also its weight, so the total is out of 100.

| Dimension | Max |
|---|---|
| Logical thinking | 25 |
| Computational thinking | 20 |
| Mathematics | 15 |
| Interest | 15 |
| Persistence | 15 |
| Readiness | 10 |

| Index | Band |
|---|---|
| ≥ 80 | A - Strong Readiness |
| ≥ 65 | B - Good Potential |
| ≥ 50 | C - Potential with Support |
| < 50 | D - Further Counselling |

A dimension below its cut-off (60% for logical, computational thinking and mathematics; 50% for the rest) recommends a remedial action, such as a Logic Workshop or a Programming Bridge Course. Bands, cut-offs and actions are set in [api/config.php](api/config.php).

## Pages

- **[portal.html](portal.html)**: applicant self-service portal in three steps: background, suitability questions, and a 20-minute practical challenge (Simple Student Grade Calculator).
- **[index.html](index.html)**: staff dashboard with two tabs:
  - *Suitability*: applicants, counsellor screening and DCS leader evaluation, intake overview, enrolling an applicant as a student.
  - *Competency*: enrolled students, semester scores, cohort averages by dimension (Chart.js) and the at-risk list.

## API (`api/`, JSON)

| Endpoint | Methods | Purpose |
|---|---|---|
| `applicants.php` | GET, POST, PUT, DELETE | Applicant records (filter by `id`, `code`, `intake`) |
| `suitability.php` | GET, POST | Suitability assessments per applicant / intake |
| `enrol.php` | POST | Turn an applicant into an enrolled student |
| `students.php` | GET, POST, DELETE | Enrolled students |
| `scores.php` | GET, POST | Semester competency scores per student |
| `analytics.php` | GET | Cohort averages and at-risk students (index < 50) |

## Setup (XAMPP)

1. Copy this folder into `htdocs/` (for example `C:\xampp\htdocs\DCS_ComT`).
2. Start Apache and MySQL from the XAMPP control panel.
3. Import [sql/code-2.sql](sql/code-2.sql) in phpMyAdmin. It creates the `dcs_assessment` database, its tables and some sample data.
4. Check the database settings in [api/config.php](api/config.php). The default is `root` with no password on port **3307**; change `DB_PORT` to `3306` if your MySQL uses the standard port.
5. Open `http://localhost/DCS_ComT/` for the staff dashboard, or `http://localhost/DCS_ComT/portal.html` for the applicant portal.

## Stack

PHP (mysqli) · MySQL / MariaDB · plain HTML, CSS and JavaScript · Chart.js (CDN).

> The pages have no login. Run the app only on a local or internal network.
