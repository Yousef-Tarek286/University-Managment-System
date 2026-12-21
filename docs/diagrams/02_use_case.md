# 2. Use Case Diagram

Maps **who can do what** across all three roles (**Student**, **Doctor**, and **Administrator**).

```mermaid
flowchart LR
  Student(["Student"])
  Doctor(["Doctor (Instructor)"])
  Admin(["Administrator"])

  subgraph UniPortal["UniPortal System Boundary"]
    UC1["Login / Logout / Profile / Change Password"]
    UC2["View Notifications & Academic Calendar"]
    UC3["Browse Course Catalog (Sections)"]
    UC4["Enroll / Drop / Join & Leave Waitlist"]
    UC5["View Grades Overview"]
    UC6["Download Course Materials"]
    UC7["Take Quizzes (Autosave & Auto-Grade)"]
    UC8["Submit Assignments"]
    UC9["Upload / Delete Course Materials"]
    UC10["Post Course Announcements"]
    UC11["Manage Question Bank & Quizzes"]
    UC12["Grade Essays, Assignments & Export Reports"]
    UC13["Manage Users & Auto-Generated IDs"]
    UC14["Manage Semesters, Rooms & Section Courses"]
    UC15["Assign / Switch Course Doctors"]
    UC16["Post System-Wide Announcements"]
    UC17["View Admin Audit Logs"]
    UC18["View GPA Dashboard & Academic History"]
    UC19["Manage Course Gradebook & Publish Grades"]
    UC20["Configure GPA Policy & Override Grades"]
  end

  Student --> UC1
  Student --> UC2
  Student --> UC3
  Student --> UC4
  Student --> UC5
  Student --> UC6
  Student --> UC7
  Student --> UC8
  Student --> UC18

  Doctor --> UC1
  Doctor --> UC2
  Doctor --> UC3
  Doctor --> UC6
  Doctor --> UC9
  Doctor --> UC10
  Doctor --> UC11
  Doctor --> UC12
  Doctor --> UC19

  Admin --> UC1
  Admin --> UC2
  Admin --> UC3
  Admin --> UC6
  Admin --> UC9
  Admin --> UC10
  Admin --> UC13
  Admin --> UC14
  Admin --> UC15
  Admin --> UC16
  Admin --> UC17
  Admin --> UC19
  Admin --> UC20
```

← [Back to Diagram Index](README.md)
