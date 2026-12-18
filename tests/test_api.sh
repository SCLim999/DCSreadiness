#!/bin/bash
# API self-check. Needs the test server: see "Testing" in README.md. Usage: bash tests/test_api.sh
B=http://127.0.0.1:8099/api
D=$(dirname "$0")
pass=0; fail=0
req() { # jar method url [json]
  local jar=$1 m=$2 u=$3 body=$4
  if [ -n "$body" ]; then curl -s -b "$D/$jar" -c "$D/$jar" -X "$m" -H "Content-Type: application/json" -d "$body" -w ' HTTP%{http_code}' "$B/$u"
  else curl -s -b "$D/$jar" -c "$D/$jar" -X "$m" -w ' HTTP%{http_code}' "$B/$u"; fi
}
check() { # name output expected-substring
  if [[ "$2" == *"$3"* ]]; then pass=$((pass+1)); else fail=$((fail+1)); echo "FAIL: $1"; echo "   expected: $3"; echo "   got: ${2:0:400}"; fi
}
rm -f "$D"/*.jar
EV='"evidence":{"logical":{"level":3,"note":"Explained each step of the sequence task"},"comp_thinking":{"level":3,"note":"Correct pseudocode with decision"},"mathematics":{"level":2,"note":"Average ok, algebra needed hints"},"interest":{"level":4,"note":"Built own Android app last year"},"persistence":{"level":3,"note":"Debugged loop error without help"},"readiness":{"level":3,"note":"Has a weekly study plan already"}}'
SC='"logical":17,"comp_thinking":14,"mathematics":9,"interest":13,"persistence":11,"readiness":7'

check "anon GET applicants blocked" "$(req anon.jar GET applicants.php)" "HTTP401"
check "needs setup" "$(req anon.jar GET login.php)" '"needs_setup":true'
check "setup short pw" "$(req admin.jar POST login.php '{"setup":true,"username":"admin","password":"short","full_name":"Admin"}')" "HTTP400"
check "setup admin" "$(req admin.jar POST login.php '{"setup":true,"username":"admin","password":"Admin12345","full_name":"System Admin"}')" '"role":"admin"'
check "second setup refused" "$(req anon.jar POST login.php '{"setup":true,"username":"x2","password":"Admin12345","full_name":"X"}')" "HTTP403"
for u in leader counsellor lecturer; do
  check "create $u" "$(req admin.jar POST users.php "{\"username\":\"$u\",\"password\":\"Pass12345\",\"full_name\":\"Test $u\",\"role\":\"$u\"}")" '"success":true'
  req $u.jar POST login.php "{\"username\":\"$u\",\"password\":\"Pass12345\"}" > /dev/null
done
check "dup username" "$(req admin.jar POST users.php '{"username":"leader","password":"Pass12345","full_name":"L2","role":"leader"}')" "already exists"
check "wrong password" "$(req anon.jar POST login.php '{"username":"leader","password":"nope"}')" "HTTP401"
check "lecturer cannot list users" "$(req lecturer.jar GET users.php)" "HTTP403"
check "lecturer cannot see applicants" "$(req lecturer.jar GET applicants.php)" "HTTP403"
check "counsellor cannot see students" "$(req counsellor.jar GET students.php)" "HTTP403"
check "admin cannot demote self" "$(req admin.jar PUT users.php '{"id":1,"role":"lecturer"}')" "HTTP400"

# Applicant + counsellor screening
OUT=$(req counsellor.jar POST applicants.php '{"applicant_code":"APPT9001","name":"Test Applicant","intended_intake":"2027-Jan","email":"test.app@example.com","prior_coding":"Basic"}')
check "create applicant" "$OUT" '"success":true'
AID=$(echo "$OUT" | grep -o '"id":[0-9]*' | cut -d: -f2)
check "bad email" "$(req counsellor.jar POST applicants.php '{"applicant_code":"APPT9002","name":"X","intended_intake":"2027-Jan","email":"bad"}')" "Invalid email"
check "bad coding option" "$(req counsellor.jar POST applicants.php '{"applicant_code":"APPT9002","name":"X","intended_intake":"2027-Jan","prior_coding":"Expert"}')" "Prior coding"
check "dup code" "$(req counsellor.jar POST applicants.php '{"applicant_code":"APPT9001","name":"X","intended_intake":"2027-Jan"}')" "already exists"

check "missing score" "$(req counsellor.jar POST suitability.php "{\"applicant_id\":$AID,\"stage\":\"Counsellor Screening\",\"logical\":17,$EV}")" "a score is required"
check "non-numeric score" "$(req counsellor.jar POST suitability.php "{\"applicant_id\":$AID,\"stage\":\"Counsellor Screening\",$SC,\"logical\":\"abc\",$EV}")" "a score is required"
check "over max" "$(req counsellor.jar POST suitability.php "{\"applicant_id\":$AID,\"stage\":\"Counsellor Screening\",$SC,\"logical\":26,$EV}")" "between 0 and 25"
check "bad step" "$(req counsellor.jar POST suitability.php "{\"applicant_id\":$AID,\"stage\":\"Counsellor Screening\",$SC,\"logical\":17.1,$EV}")" "steps of 0.25"
check "no evidence" "$(req counsellor.jar POST suitability.php "{\"applicant_id\":$AID,\"stage\":\"Counsellor Screening\",$SC}")" "choose a rubric level"
check "level mismatch" "$(req counsellor.jar POST suitability.php "{\"applicant_id\":$AID,\"stage\":\"Counsellor Screening\",$SC,\"logical\":20,$EV}")" "does not match level"
EVSHORT=${EV/Explained each step of the sequence task/short}
check "short evidence" "$(req counsellor.jar POST suitability.php "{\"applicant_id\":$AID,\"stage\":\"Counsellor Screening\",$SC,$EVSHORT}")" "at least 10 characters"
check "counsellor cannot do leader stage" "$(req counsellor.jar POST suitability.php "{\"applicant_id\":$AID,\"stage\":\"DCS Leader Evaluation\",$SC,$EV}")" "HTTP403"
check "self stage via staff api refused" "$(req counsellor.jar POST suitability.php "{\"applicant_id\":$AID,\"stage\":\"Applicant Self-Assessment\",$SC,$EV}")" "Invalid stage"
check "unknown applicant" "$(req counsellor.jar POST suitability.php "{\"applicant_id\":999999,\"stage\":\"Counsellor Screening\",$SC,$EV}")" "HTTP404"
check "valid screening" "$(req counsellor.jar POST suitability.php "{\"applicant_id\":$AID,\"stage\":\"Counsellor Screening\",$SC,$EV,\"assessor_name\":\"Spoofed\"}")" '"readiness_score":71'
check "leader evaluation" "$(req leader.jar POST suitability.php "{\"applicant_id\":$AID,\"stage\":\"DCS Leader Evaluation\",$SC,$EV}")" '"category":"B - Good Potential"'
# a later screening must not downgrade the status
req counsellor.jar POST suitability.php "{\"applicant_id\":$AID,\"stage\":\"Counsellor Screening\",$SC,$EV}" > /dev/null
OUT=$(req counsellor.jar GET "suitability.php?applicant_id=$AID")
check "status stays Leader Evaluated" "$OUT" '"screening_status":"Leader Evaluated"'
check "assessor from login, not spoofed" "$OUT" '"assessor_name":"Test counsellor"'
check "latest is leader stage" "$(echo "$OUT" | grep -o '"latest":{"id":[0-9]*,"stage":"[^"]*"')" 'DCS Leader Evaluation'
check "evidence returned" "$OUT" 'Built own Android app'

# Public portal
check "portal lookup hides PII" "$(req anon.jar GET 'portal.php?code=APPT9001')" '{"found":true,"applicant_code":"APPT9001","intended_intake":"2027-Jan","already_submitted":false}'
ANS='"answers":{"p_log1":2,"p_log2":0,"p_log3":2,"p_ct1":1,"p_ct2":0,"p_math1":1,"p_math2":1,"p_int1":0,"p_int2":0,"p_per1":2,"p_per2":0,"p_rd1":0,"p_rd2":0},"sequence":["input","avg","decide","display"]'
check "portal wrong email refused" "$(req anon.jar POST portal.php "{\"applicant\":{\"applicant_code\":\"APPT9001\",\"name\":\"Test Applicant\",\"intended_intake\":\"2027-Jan\",\"email\":\"other@example.com\"},$ANS}")" "HTTP403"
check "portal missing answer" "$(req anon.jar POST portal.php "{\"applicant\":{\"applicant_code\":\"APPT9001\",\"name\":\"Test Applicant\",\"intended_intake\":\"2027-Jan\",\"email\":\"TEST.app@example.com\"},\"answers\":{\"p_log1\":2},\"sequence\":[\"input\",\"avg\",\"decide\",\"display\"]}")" "answer every question"
check "portal client scores ignored, full marks = 100" "$(req anon.jar POST portal.php "{\"applicant\":{\"applicant_code\":\"APPT9001\",\"name\":\"Test Applicant\",\"intended_intake\":\"2027-Jan\",\"email\":\"TEST.app@example.com\"},$ANS,\"logical\":0}")" '"readiness_score":100'
check "portal second submit refused" "$(req anon.jar POST portal.php "{\"applicant\":{\"applicant_code\":\"APPT9001\",\"name\":\"Test Applicant\",\"intended_intake\":\"2027-Jan\",\"email\":\"test.app@example.com\"},$ANS}")" "HTTP409"
OUT=$(req anon.jar POST portal.php "{\"applicant\":{\"name\":\"Walk In\",\"intended_intake\":\"2027-Jan\"},$ANS}")
check "portal new applicant gets generated code" "$OUT" '"applicant_code":"APP'
check "portal response has no email" "$OUT" '"applicant":{"applicant_code"'
OUT=$(req counsellor.jar GET "suitability.php?applicant_id=$AID")
check "self-assessment does not replace leader as latest" "$(echo "$OUT" | grep -o '"latest":{"id":[0-9]*,"stage":"[^"]*"')" 'DCS Leader Evaluation'
check "status still Leader Evaluated after portal" "$OUT" '"screening_status":"Leader Evaluated"'

# Analytics consistency: categories total == evaluated_count, self-only applicants excluded
OUT=$(req leader.jar GET "suitability.php?intake=2027-Jan")
check "intake analytics: 1 evaluated, 1 self-only" "$OUT" '"evaluated_count":1,"self_assessed_only":1'
check "intake averages from leader record" "$OUT" '"logical":68'
check "category counts" "$OUT" '"categories":{"A":0,"B":1,"C":0,"D":0}'

# Enrol + semester scores
check "counsellor cannot enrol" "$(req counsellor.jar POST enrol.php "{\"applicant_id\":$AID,\"student_id\":\"DCST9001\"}")" "HTTP403"
check "leader enrols" "$(req leader.jar POST enrol.php "{\"applicant_id\":$AID,\"student_id\":\"DCST9001\"}")" '"baseline_copied":true'
check "duplicate enrol id" "$(req leader.jar POST enrol.php "{\"applicant_id\":$AID,\"student_id\":\"DCST9001\"}")" "already exists"
SID=$(req lecturer.jar GET students.php | grep -o '"id":[0-9]*,"student_id":"DCST9001"' | cut -d: -f2 | cut -d, -f1)
check "student id found" "id=$SID" "id=3"
[ -n "$SID" ] || SID=0
check "baseline in history with evidence" "$(req lecturer.jar GET "scores.php?student_id=$SID")" 'Admission Baseline'
EVLOW='"evidence":{"logical":{"level":1,"note":"Struggled with nested conditions in lab"},"comp_thinking":{"level":1,"note":"Could not order steps unaided"},"mathematics":{"level":1,"note":"Weak on percentages in quiz"},"interest":{"level":2,"note":"Attends but rarely asks questions"},"persistence":{"level":1,"note":"Stops when errors appear"},"readiness":{"level":2,"note":"Needs reminders to submit work"}}'
check "lecturer adds Sem1 (at risk)" "$(req lecturer.jar POST scores.php "{\"student_id\":$SID,\"semester\":\"Sem1\",\"logical\":10,\"comp_thinking\":8,\"mathematics\":6,\"interest\":8,\"persistence\":5,\"readiness\":5,$EVLOW}")" '"success":true'
check "duplicate semester refused" "$(req lecturer.jar POST scores.php "{\"student_id\":$SID,\"semester\":\"Sem1\",\"logical\":10,\"comp_thinking\":8,\"mathematics\":6,\"interest\":8,\"persistence\":5,\"readiness\":5,$EVLOW}")" "HTTP409"
check "unknown student" "$(req lecturer.jar POST scores.php "{\"student_id\":999999,\"semester\":\"Sem1\",$SC,$EV}")" "HTTP404"
check "student list uses latest (Sem1) and flags risk" "$(req lecturer.jar GET students.php)" '"student_id":"DCST9001","name":"Test Applicant","intake":"2027-Jan","index_score":42,"grade":"D - Further Counselling","at_risk":true'
OUT=$(req lecturer.jar GET analytics.php)
check "cohort avg uses latest only (Sem1 logical 40%)" "$OUT" '"logical":40'
check "risk list" "$OUT" '"student_id":"DCST9001"'
check "rubric endpoint" "$(req lecturer.jar GET rubric.php)" '"logical":{"max":25,"levels":[{"level":1,"en":"Beginning","zh":"\u521d\u59cb","min":0,"max":12.25'
check "lecturer cannot delete student" "$(req lecturer.jar DELETE "students.php?id=$SID")" "HTTP403"

# Development profile & interventions
check "counsellor cannot see development" "$(req counsellor.jar GET "development.php?student_id=$SID")" "HTTP403"
OUT=$(req lecturer.jar GET "development.php?student_id=$SID")
check "profile from latest (Sem1)" "$OUT" '"semester":"Sem1","index":42'
check "6 areas to strengthen" "$OUT" '"areas_to_strengthen":6'
check "suggested activity for level 1 logic" "$OUT" 'Weekly guided logic puzzles'
USERS=$(req admin.jar GET users.php)
LECT_ID=$(echo "$USERS" | grep -o '"id":[0-9]*,"username":"lecturer"' | cut -d: -f2 | cut -d, -f1)
COUN_ID=$(echo "$USERS" | grep -o '"id":[0-9]*,"username":"counsellor"' | cut -d: -f2 | cut -d, -f1)
IV="\"student_id\":$SID,\"dimension\":\"logical\",\"recommended_intervention\":\"Weekly guided logic puzzles\",\"target_date\":\"2027-03-31\""
check "intervention needs responsible" "$(req lecturer.jar POST development.php "{$IV}")" "Choose an active lecturer"
check "counsellor cannot be responsible" "$(req lecturer.jar POST development.php "{$IV,\"responsible_user_id\":$COUN_ID}")" "Choose an active lecturer"
check "bad target date" "$(req lecturer.jar POST development.php "{\"student_id\":$SID,\"dimension\":\"logical\",\"recommended_intervention\":\"Weekly guided logic puzzles\",\"target_date\":\"2027-02-30\",\"responsible_user_id\":$LECT_ID}")" "Target date"
check "bad dimension" "$(req lecturer.jar POST development.php "{\"student_id\":$SID,\"dimension\":\"coding\",\"recommended_intervention\":\"Weekly guided logic puzzles\",\"target_date\":\"2027-03-31\",\"responsible_user_id\":$LECT_ID}")" "Choose a dimension"
OUT=$(req lecturer.jar POST development.php "{$IV,\"responsible_user_id\":$LECT_ID,\"progress_note\":\"Agreed plan with student\"}")
check "create intervention" "$OUT" '"success":true'
IID=$(echo "$OUT" | grep -o '"id":[0-9]*' | cut -d: -f2)
req lecturer.jar POST development.php "{\"student_id\":$SID,\"dimension\":\"mathematics\",\"recommended_intervention\":\"Extra problem-solving exercises\",\"target_date\":\"2020-01-01\",\"responsible_user_id\":$LECT_ID}" > /dev/null
OUT=$(req lecturer.jar GET "development.php?student_id=$SID")
check "baseline is Sem1 at 40%" "$OUT" '"baseline":{"id":'
check "awaiting follow-up" "$OUT" '"followup":null,"improvement":null'
check "past target flagged overdue" "$OUT" '"target_date":"2020-01-01","status":"Planned","overdue":true'
check "progress log has author" "$OUT" 'Test lecturer] Agreed plan with student'
BASE_ASM=$(echo "$OUT" | grep -o '"id":[0-9]*,"semester":"Admission Baseline"' | cut -d: -f2 | cut -d, -f1)
check "earlier assessment refused as follow-up" "$(req lecturer.jar PUT development.php "{\"id\":$IID,\"followup_assessment_id\":$BASE_ASM}")" "later assessment"
EV2=${EVLOW/\"level\":1,\"note\":\"Struggled with nested conditions in lab\"/\"level\":2,\"note\":\"Solved nested conditions with one hint\"}
check "lecturer adds Sem2" "$(req lecturer.jar POST scores.php "{\"student_id\":$SID,\"semester\":\"Sem2\",\"logical\":15,\"comp_thinking\":8,\"mathematics\":6,\"interest\":8,\"persistence\":5,\"readiness\":5,$EV2}")" '"success":true'
SEM2=$(req lecturer.jar GET "development.php?student_id=$SID" | grep -o '"id":[0-9]*,"semester":"Sem2"' | cut -d: -f2 | cut -d, -f1)
check "set follow-up + complete" "$(req lecturer.jar PUT development.php "{\"id\":$IID,\"followup_assessment_id\":$SEM2,\"status\":\"Completed\",\"progress_note\":\"Finished 6 weeks of puzzles\"}")" '"success":true'
OUT=$(req lecturer.jar GET "development.php?student_id=$SID")
check "improvement 40% -> 60% = +20" "$OUT" '"semester":"Sem2","pct":60'
check "improvement value" "$OUT" '"improvement":20'
check "newest progress first" "$OUT" 'Finished 6 weeks of puzzles\n['
check "lecturer cannot delete intervention" "$(req lecturer.jar DELETE "development.php?id=$IID")" "HTTP403"
check "leader deletes intervention" "$(req leader.jar DELETE "development.php?id=$IID")" '"deleted":1'

# Deactivated user loses access immediately
LID=$(req admin.jar GET users.php | grep -o '"id":[0-9]*,"username":"lecturer"' | cut -d: -f2 | cut -d, -f1)
req admin.jar PUT users.php "{\"id\":$LID,\"active\":false}" > /dev/null
check "deactivated lecturer blocked" "$(req lecturer.jar GET students.php)" "HTTP401"
check "logout" "$(req counsellor.jar DELETE login.php)" '"success":true'
check "after logout blocked" "$(req counsellor.jar GET applicants.php)" "HTTP401"

echo "passed $pass, failed $fail"
