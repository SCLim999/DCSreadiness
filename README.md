# ViTrox College · DCS Suitability & Readiness System

Web app for the **Diploma in Computer Science (DCS)** programme. It covers two things:

1. **Applicant suitability**: before enrolment, an applicant fills in a portal and is screened by a counsellor, then evaluated by the DCS leader.
2. **Student competency**: after enrolment, each student is assessed every semester on the same six dimensions, and students at risk are flagged.

Staff log in with a role. Every staff score is backed by a rubric level and a written evidence note. The interface is bilingual (English / 中文).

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

A dimension below its cut-off (60% for logical, computational thinking and mathematics; 50% for the rest) recommends a remedial action, such as a Logic Workshop or a Programming Bridge Course. Bands, cut-offs, actions and rubric descriptors are all set in [api/config.php](api/config.php).

### Which record counts

Every list, report, export and chart uses the same rule:

- **Applicant**: the DCS Leader Evaluation if there is one, otherwise the Counsellor Screening, otherwise the self-assessment; the newest of that stage wins. Intake analytics (averages, A–D counts, support list) only count staff-assessed applicants, and show how many have only a self-assessment.
- **Student**: the newest semester record. Cohort averages and the at-risk list use only that record, not every record ever saved. Each student can have one record per semester.
- An applicant's status only moves forward (Pending → Self-Assessed → Screened → Leader Evaluated).
- **Needs support**: staff-assessed applicant below 65. **At risk**: enrolled student below 50.

## Evidence-based rubrics

Each dimension has four rubric levels that share the band cut-offs, measured as a percentage of the dimension's maximum: **Beginning** (< 50%), **Developing** (50–64%), **Proficient** (65–79%) and **Exemplary** (80%+). For every dimension, the assessor:

1. picks a level, which shows its descriptor and limits the score to that level's range (typing a score picks its level automatically);
2. enters the score (0.25 steps);
3. writes an evidence note (10–1000 characters) saying what they observed.

The server rejects scores that are missing, out of range, off-step, don't match the chosen level, or have no evidence. The evidence appears in the applicant report and in the student's assessment history. Portal self-assessments are scored by the server and record their answers as evidence automatically.

## Student development profile & interventions

Opening an enrolled student shows their **Individual Student Development Profile**, built from their latest assessment:

- the overall competency index and band, plus how many dimensions need strengthening;
- each dimension's % with a development status taken from its rubric level: **Priority support** (Beginning), **Needs improvement** (Developing), **On track** (Proficient), **Strength** (Exemplary);
- **recommended development activities**, weakest dimension first, for example *Computational Thinking: weekly algorithm and flowchart activities* or *Learning Readiness: maintain current habits and encourage group presentations*. Activities per dimension and level are set in `DEVELOPMENT_ACTIVITIES` in [api/config.php](api/config.php).

For any dimension that needs work, **＋ Plan intervention** opens a form prefilled with the suggestion. Each intervention records:

| Field | Notes |
|---|---|
| Recommended intervention | Editable text (5–2000 characters) |
| Responsible lecturer | An active lecturer or programme leader |
| Target completion date | Flagged **Overdue** when past and still Planned / In Progress |
| Student progress | Status (Planned, In Progress, Completed, Cancelled) plus a progress log; each update is stamped with date and author, newest first |
| Follow-up assessment | A later semester assessment of the same student |
| Improvement achieved | Calculated: the dimension's % in the follow-up minus its % in the baseline (the latest assessment when the intervention was planned), e.g. *+20 pts, 40% (Sem1) → 60% (Sem2)* |

Admins, programme leaders and lecturers can plan and update interventions; only admins and programme leaders can delete them.

## Roles

| Role | Can do |
|---|---|
| Admin | Everything, plus staff accounts |
| Programme Leader | Applicants, counsellor screening, leader evaluation, enrolment, enrolled students and scores |
| Counsellor | Applicants and counsellor screening |
| Lecturer | Enrolled students, semester scores and interventions |

Only admins and programme leaders can delete. The assessor's name on each record comes from their login. Passwords are stored as PHP `password_hash`. A deactivated account loses access on its next request.

## Pages

- **[login.html](login.html)**: staff login. On first run, when there are no accounts yet, it creates the first admin.
- **[index.html](index.html)**: staff dashboard; tabs appear according to role:
  - *Suitability*: applicants, counsellor screening and DCS leader evaluation, intake overview, enrolling an applicant as a student.
  - *Competency*: enrolled students, semester scores, cohort averages by dimension (Chart.js) and the at-risk list.
  - *Staff Accounts* (admin): create accounts, change roles, deactivate, reset passwords.
- **[portal.html](portal.html)**: public applicant portal (no login) in three steps: background, suitability questions, and a practical challenge (Simple Student Grade Calculator). The answer key stays on the server. Looking up an Applicant ID shows no personal details, an existing applicant must enter the email (or, if none is on record, the name) the counsellor registered, and each applicant can submit one self-assessment.

## API (`api/`, JSON)

| Endpoint | Methods | Who | Purpose |
|---|---|---|---|
| `login.php` | GET, POST, DELETE | anyone | Current user, log in (or first-admin setup), log out |
| `users.php` | GET, POST, PUT | admin | Staff accounts |
| `rubric.php` | GET | staff | Rubric levels, score ranges and descriptors |
| `portal.php` | GET, POST | public | Applicant ID lookup; submit self-assessment (server-scored) |
| `applicants.php` | GET, POST, PUT, DELETE | admin, leader, counsellor (delete: admin, leader) | Applicant records |
| `suitability.php` | GET, POST | admin, leader, counsellor (leader stage: admin, leader) | Staff assessments per applicant; intake analytics |
| `enrol.php` | POST | admin, leader | Turn an applicant into an enrolled student (copies the counting staff assessment as baseline) |
| `students.php` | GET, POST, DELETE | admin, leader, lecturer (delete: admin, leader) | Enrolled students |
| `scores.php` | GET, POST | admin, leader, lecturer | Semester scores per student |
| `analytics.php` | GET | admin, leader, lecturer | Cohort averages and at-risk students |
| `development.php` | GET, POST, PUT, DELETE | admin, leader, lecturer (delete: admin, leader) | Student development profile; plan, update and follow up interventions |

## Setup (XAMPP)

1. Copy this folder into `htdocs/` (for example `C:\xampp\htdocs\DCS_ComT`).
2. Start Apache and MySQL from the XAMPP control panel.
3. Import [sql/code-2.sql](sql/code-2.sql) in phpMyAdmin. It creates the `dcs_assessment` database, its tables and some sample data. **Upgrading an existing database:** import the same file again; it adds any missing tables (`users`, `interventions`) and columns and keeps your data.
4. Check the database settings in [api/config.php](api/config.php). The default is `root` with no password on port **3307**; change `DB_PORT` to `3306` if your MySQL uses the standard port.
5. Open `http://localhost/DCS_ComT/`. You are sent to the login page; create the first admin there, then add staff under *Staff Accounts*.
6. Applicants use `http://localhost/DCS_ComT/portal.html` (no login).

## Testing

`tests/test_api.sh` runs 83 API checks (roles, validation, rubric rules, portal, analytics consistency, interventions) against a **copy** of the database, never the real one:

```bash
# 1. Make a test copy with the upgrade applied
mysql -uroot -P3307 -e "CREATE DATABASE dcs_assessment_test"
mysqldump -uroot -P3307 dcs_assessment | mysql -uroot -P3307 dcs_assessment_test
sed 's/dcs_assessment;/dcs_assessment_test;/; s/EXISTS dcs_assessment /EXISTS dcs_assessment_test /' sql/code-2.sql | mysql -uroot -P3307
# 2. Serve the app against the copy, then run the checks (expects no staff accounts in the copy)
DCS_DB_NAME=dcs_assessment_test php -S 127.0.0.1:8099 -t . &
bash tests/test_api.sh
```

## Stack

PHP (mysqli, sessions) · MySQL / MariaDB · plain HTML, CSS and JavaScript · Chart.js (CDN).

> Run the app on a local or internal network, or behind HTTPS: the login sends passwords to the server, which needs HTTPS outside a trusted network.
