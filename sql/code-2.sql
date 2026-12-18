CREATE DATABASE IF NOT EXISTS dcs_assessment CHARACTER SET utf8mb4;
USE dcs_assessment;

-- Existing enrolled students & semester competency assessments
CREATE TABLE IF NOT EXISTS students (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id VARCHAR(20) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    intake VARCHAR(20) NOT NULL,          -- e.g. 2025-Jan
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS assessments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    semester VARCHAR(50) NOT NULL,        -- e.g. Sem1, Sem2
    logical DECIMAL(5,2) DEFAULT 0,       -- Max 25
    comp_thinking DECIMAL(5,2) DEFAULT 0, -- Max 20
    mathematics DECIMAL(5,2) DEFAULT 0,   -- Max 15
    interest DECIMAL(5,2) DEFAULT 0,      -- Max 15
    persistence DECIMAL(5,2) DEFAULT 0,   -- Max 15
    readiness DECIMAL(5,2) DEFAULT 0,     -- Max 10
    evidence JSON NULL,                   -- {dimension: {level: 1-4, note: "..."}}
    assessor_user_id INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
);

-- Option 3 Combined System: Applicants & Suitability Assessments
CREATE TABLE IF NOT EXISTS applicants (
    id INT AUTO_INCREMENT PRIMARY KEY,
    applicant_code VARCHAR(25) UNIQUE NOT NULL, -- e.g. APP2026001
    name VARCHAR(100) NOT NULL,
    email VARCHAR(120) DEFAULT '',
    phone VARCHAR(30) DEFAULT '',
    intended_intake VARCHAR(30) NOT NULL,       -- e.g. 2026-May
    math_background VARCHAR(80) DEFAULT 'SPM Mathematics',
    prior_coding VARCHAR(40) DEFAULT 'None',    -- None / Basic / Intermediate
    counsellor_notes TEXT,
    screening_status VARCHAR(40) DEFAULT 'Pending Screening', -- Pending Screening / Screened / Leader Evaluated
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS suitability_assessments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    applicant_id INT NOT NULL,
    stage VARCHAR(50) NOT NULL,                 -- Counsellor Screening / DCS Leader Evaluation
    logical DECIMAL(5,2) DEFAULT 0,             -- Max 25
    comp_thinking DECIMAL(5,2) DEFAULT 0,       -- Max 20
    mathematics DECIMAL(5,2) DEFAULT 0,         -- Max 15
    interest DECIMAL(5,2) DEFAULT 0,            -- Max 15
    persistence DECIMAL(5,2) DEFAULT 0,         -- Max 15
    readiness DECIMAL(5,2) DEFAULT 0,           -- Max 10
    practical_task VARCHAR(120) DEFAULT 'Simple Student Grade Calculator',
    practical_notes TEXT,
    interest_choice VARCHAR(150) DEFAULT '',
    quiz_answers JSON NULL,
    assessor_name VARCHAR(100) DEFAULT '',
    remarks TEXT,
    evidence JSON NULL,                         -- {dimension: {level: 1-4, note: "..."}}
    assessor_user_id INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (applicant_id) REFERENCES applicants(id) ON DELETE CASCADE
);

-- Staff accounts (passwords stored as PHP password_hash). The first admin is created from login.html.
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    role ENUM('admin','leader','counsellor','lecturer') NOT NULL,
    active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Development interventions planned for enrolled students, one dimension each.
-- Improvement = dimension % in the follow-up assessment minus % in the baseline (latest assessment when planned).
CREATE TABLE IF NOT EXISTS interventions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    dimension VARCHAR(30) NOT NULL,             -- logical / comp_thinking / mathematics / interest / persistence / readiness
    recommended_intervention TEXT NOT NULL,
    responsible_user_id INT NULL,               -- lecturer or programme leader in users
    target_date DATE NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'Planned', -- Planned / In Progress / Completed / Cancelled
    progress_notes TEXT,                        -- dated log, newest first
    baseline_assessment_id INT NULL,
    followup_assessment_id INT NULL,
    created_by INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
    FOREIGN KEY (baseline_assessment_id) REFERENCES assessments(id) ON DELETE SET NULL,
    FOREIGN KEY (followup_assessment_id) REFERENCES assessments(id) ON DELETE SET NULL
);

-- Upgrade path for databases created before authentication & rubrics (safe to re-run)
ALTER TABLE assessments ADD COLUMN IF NOT EXISTS evidence JSON NULL AFTER readiness;
ALTER TABLE assessments ADD COLUMN IF NOT EXISTS assessor_user_id INT NULL AFTER evidence;
ALTER TABLE suitability_assessments ADD COLUMN IF NOT EXISTS evidence JSON NULL AFTER remarks;
ALTER TABLE suitability_assessments ADD COLUMN IF NOT EXISTS assessor_user_id INT NULL AFTER evidence;

-- Sample Applicants for Option 3 Combined System
INSERT IGNORE INTO applicants (applicant_code, name, email, phone, intended_intake, math_background, prior_coding, counsellor_notes, screening_status) VALUES
('APP2026001', 'Tan Wei Ming', 'weiming.tan@example.com', '012-3456789', '2026-May', 'SPM Add Maths (B+)', 'Basic', 'Strong interest in game & software development; completed initial counsellor screening.', 'Leader Evaluated'),
('APP2026002', 'Nurul Aisyah', 'aisyah.n@example.com', '013-9876543', '2026-May', 'SPM Mathematics (B)', 'None', 'No prior coding experience, eager to learn; needs maths support check.', 'Screened'),
('APP2026003', 'Darren Lim', 'darren.lim@example.com', '016-5554321', '2026-May', 'SPM Mathematics (C)', 'None', 'Unsure about programming; recommended for further counselling & intro activity.', 'Screened');

INSERT INTO suitability_assessments (applicant_id, stage, logical, comp_thinking, mathematics, interest, persistence, readiness, practical_task, practical_notes, interest_choice, assessor_name, remarks)
SELECT a.id, 'Counsellor Screening', 21.0, 16.0, 10.0, 13.5, 11.5, 7.0, 'Simple Student Grade Calculator', 'Structured pseudocode clearly with input-process-output.', 'Developing a mobile application', 'Counsellor Sarah', 'Good potential; recommend mathematics refresher.'
FROM applicants a WHERE a.applicant_code = 'APP2026001'
AND NOT EXISTS (SELECT 1 FROM suitability_assessments sa WHERE sa.applicant_id = a.id AND sa.stage = 'Counsellor Screening');

INSERT INTO suitability_assessments (applicant_id, stage, logical, comp_thinking, mathematics, interest, persistence, readiness, practical_task, practical_notes, interest_choice, assessor_name, remarks)
SELECT a.id, 'DCS Leader Evaluation', 21.25, 16.0, 9.75, 13.5, 11.25, 7.0, 'Simple Student Grade Calculator', 'Demonstrated solid problem breakdown and pass/fail condition logic in 20-min practical.', 'Developing a mobile application', 'DCS Programme Leader', 'Good potential for Diploma in Computer Science. Additional mathematics preparation is recommended.'
FROM applicants a WHERE a.applicant_code = 'APP2026001'
AND NOT EXISTS (SELECT 1 FROM suitability_assessments sa WHERE sa.applicant_id = a.id AND sa.stage = 'DCS Leader Evaluation');

INSERT INTO suitability_assessments (applicant_id, stage, logical, comp_thinking, mathematics, interest, persistence, readiness, practical_task, practical_notes, interest_choice, assessor_name, remarks)
SELECT a.id, 'Counsellor Screening', 17.5, 13.0, 8.5, 12.0, 11.0, 7.0, 'Simple Student Grade Calculator', 'Understood average calculation; needed minor hint on pass/fail threshold.', 'Designing a website', 'Counsellor Sarah', 'Good potential; ready for DCS Programme Leader review.'
FROM applicants a WHERE a.applicant_code = 'APP2026002'
AND NOT EXISTS (SELECT 1 FROM suitability_assessments sa WHERE sa.applicant_id = a.id AND sa.stage = 'Counsellor Screening');

INSERT INTO suitability_assessments (applicant_id, stage, logical, comp_thinking, mathematics, interest, persistence, readiness, practical_task, practical_notes, interest_choice, assessor_name, remarks)
SELECT a.id, 'Counsellor Screening', 10.0, 8.0, 6.0, 8.0, 7.0, 5.0, 'Simple Student Grade Calculator', 'Struggled to sequence steps; needs guided introductory computing activity.', 'None of the above, but I want to explore computing', 'Counsellor Sarah', 'Recommend further counselling and introductory computing workshop before enrolment.'
FROM applicants a WHERE a.applicant_code = 'APP2026003'
AND NOT EXISTS (SELECT 1 FROM suitability_assessments sa WHERE sa.applicant_id = a.id AND sa.stage = 'Counsellor Screening');
