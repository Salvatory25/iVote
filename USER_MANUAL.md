# iVote — Complete Platform & SAUTSO Election User Manual

**Live Application:** https://i-vote-two.vercel.app  
**Core Principle:** *Verify the voter, protect the vote.*  
**Supported Languages:** English (`EN`) & Kiswahili (`SW`) — toggle anytime from the top bar.

---

## 1. Roles & Portals Overview

| Role | Entry URL | Capabilities |
| --- | --- | --- |
| **Super Administrator** | `/super-admin/dashboard` | Full platform oversight: verify/approve or suspend institutions, manage subscription plans, manage users, inspect platform audit logs, and switch into any institution. Cannot view individual secret ballots. |
| **Institution Administrator (e.g. SAUTSO Electoral Chair)** | `/institution/dashboard` | Manage institution profile & settings, upload CSV/Excel voter registers, create elections, upload candidate photos, open/close voting, run verified tallies, publish results, and download official PDF/Excel reports. |
| **Election Manager / Officer** | `/institution/dashboard` | Manage assigned elections, candidates, voters, and monitor live turnout according to assigned permissions. |
| **Auditor / Observer (Read-Only)** | `/auditor/dashboard` | Inspect election configurations, immutable audit logs, and published reports with zero write access. |
| **Student / Voter** | `/vote/<election-ref>` | No password needed. Verify using Student Registration Number + 6-digit SMS (`MacTech`) or Email OTP, cast a secret ballot, receive a confirmation receipt, and verify receipt inclusion at `/verify-receipt`. |

---

## 2. Super Administrator Guide

### 2.1 Signing In
1. Open https://i-vote-two.vercel.app/login.
2. Enter your Super Admin email and password.
3. You are routed directly to **Super Admin -> Platform Overview**.
4. Use the top bar switcher (**Super Admin | Institution | Voter | Auditor**) to inspect any portal, and use the sidebar dropdown to switch between institutions.

### 2.2 Verifying & Approving Newly Registered Institutions
1. When an organization submits `/register`, it automatically appears under **Super Admin -> Institutions -> Pending**.
2. Pending institutions are **blocked** from creating elections or importing voters until you approve them.
3. Review the institution's name, official email, phone, and primary administrator, then click **Verify & Approve**.

### 2.3 Suspending or Reactivating an Institution
1. Open **Super Admin -> Institutions**.
2. Click **Suspend**, enter the official suspension reason (recorded in the immutable audit log), and confirm.
3. Suspended institutions immediately lose operational access while all completed election records remain preserved.
4. Click **Reactivate** anytime to restore access.

---

## 3. Institution Administrator Guide (SAUT / SAUTSO Election Day Playbook)

### Step 1: Prepare & Upload the Voter Register (e.g. 500+ SAUT Students)
1. Go to **Institution Console -> Voters**.
2. Click **CSV Template** to download the exact format (`registration_number, full_name, email, phone, faculty, department, class_name, membership_category`).
3. Click **Bulk Import (CSV / XLSX)** and upload your `.csv` or `.xlsx` file.
4. Review the automated validation preview:
   - Duplicate registration numbers (within the file or already in the database) are automatically flagged and rejected.
   - Missing names, invalid emails, or rows missing both email and phone are flagged with exact row numbers.
5. Click **Confirm Import** to save all valid voters.

### Step 2: Create the Election (7-Step Wizard)
1. Go to **Institution Console -> Elections -> Create Election**.
2. Complete all 7 steps:
   - **Step 1 (Basic Info):** Title (e.g. *SAUTSO General Election 2026*), Reference Code (e.g. `SAUTSO-2026`), Category, Language (`EN` or `SW`).
   - **Step 2 (Schedule):** Voting Start & Closing date/time (`Africa/Dar_es_Salaam`), grace period.
   - **Step 3 (Rules):** Voting method, abstention policy, tie-handling rule (e.g. *Runoff Election*), and keep **Interim Candidate Totals Sealed** (recommended default).
   - **Step 4 (Positions):** Add President, Vice President, Faculty Representatives, etc., with max selections per seat.
   - **Step 5 (Candidates):** Add candidates now or later in **Candidates**.
   - **Step 6 (Eligible Voters):** Assign all eligible institutional voters or filter by department.
   - **Step 7 (Review & Create):** Save as **Draft** (or publish immediately).

### Step 3: Upload Candidate Photos
1. Go to **Institution Console -> Candidates**.
2. Select the election and position, enter candidate name/reg number/manifesto, and click **Upload Photo** (`.jpg`, `.png`, `.webp` up to 5 MB).
3. Approve or withdraw nominations as needed. *(Note: Once voting opens, positions, candidates, and core rules automatically lock for integrity.)*

### Step 4: Open Voting & Distribute the Link / QR Code
1. Open your election in **Institution Console -> Elections -> Manage**.
2. Click **Sync Eligible Register** if you added new students after creating the election.
3. Click **Publish Election**, then click **Open Voting**.
4. In the **Direct Voter Access Link & Campus QR Code** card:
   - Click **Copy Link** (`https://i-vote-two.vercel.app/vote/SAUTSO-2026`) to share on WhatsApp/SMS/email.
   - Click **Download QR Code** to print on campus posters and lecture-hall screens.

### Step 5: Monitor Turnout Live
- While voting is `open`, the Election Workspace automatically refreshes every 15 seconds showing:
  - **Eligible Voters**
  - **Verified Voters**
  - **Ballots Submitted**
  - **Turnout %**
- Candidate vote totals remain **strictly sealed** during voting.

### Step 6: Close Voting, Tally & Publish Official Results
1. When voting ends, click **Close Voting** (freezes ballot acceptance immediately).
2. Click **Run Verified Tally**:
   - The server verifies the SHA-256 hash chain across every encrypted ballot, decrypts ballots strictly on the server, calculates counts/percentages, and flags any ties without auto-resolving.
3. Review the tallied results, then click **Publish Official Results**.
4. Export results using:
   - **Print Official PDF Certificate** (includes SAUT header, turnout, candidate table, winner/tie status, verification digest, and signature lines for the Electoral Chair & Dean of Students).
   - **Download Excel Report (`.xlsx`)**.

---

## 4. Student / Voter Guide (Takes Under 60 Seconds)

Students do **not** need to sign up or create a password.

1. **Open the Voting Link** (or scan the campus QR code) on your phone or computer.
2. **Enter your Student Registration Number** (exactly as listed in the SAUT register).
3. **Choose OTP Channel:**
   - **Phone Number (SMS OTP)** — receives a 6-digit SMS from **`MacTech`**.
   - **Email Address (OTP)** — receives a 6-digit email code.
4. **Enter the 6-digit Code** (if delayed, tap **Resend Code** after the 60-second timer).
5. **Select Your Candidates:** Tap your chosen candidate for each position (or tap **Abstain** where permitted).
   - *Safety Note:* If your phone refreshes or loses signal before you submit, simply re-verify — your right to vote is only consumed when you tap **Cast Secret Ballot**.
6. **Review & Submit:** Verify your choices on the review screen, then tap **Cast Secret Ballot**.
7. **Save Your Receipt:** Screenshot or note your Confirmation Receipt (`IVT-XXXX-XXXX-XXXX`). Candidate choices are **never** printed on receipts to protect secrecy.
8. **Verify Inclusion Anytime:** Open https://i-vote-two.vercel.app/verify-receipt and enter your `IVT-XXXX-XXXX-XXXX` code to confirm your encrypted ballot is sealed in the official vault.

---

## 5. Security & Session Guidelines

- **Automatic Idle Session Timeout:** Authenticated admin, officer, and auditor sessions automatically sign out after **30 minutes of inactivity**.
- **Voter Session Security:** Voter verification tokens and ballot selections live **only in volatile browser memory** (never in `localStorage` or cookies) and are wiped immediately after submission.
- **Credential Hygiene:**
  - Rotate the initial Super Admin password after setup.
  - Keep all SMS/Email API keys strictly in backend secrets — never in frontend code or GitHub.
- **Data Preservation:** Completed election records, tallies, and append-only audit logs are permanently protected against modification or accidental deletion.
