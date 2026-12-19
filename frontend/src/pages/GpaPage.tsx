import { useEffect, useMemo, useState } from "react";
import MainLayout from "../components/layout/MainLayout";
import Card from "../components/layout/common/Card";
import LoadingSpinner from "../components/layout/common/LoadingSpinner";
import { useAuth } from "../context/AuthContext";
import { getMyGpaReport } from "../services/gpaService";
import type { GpaSemesterSummary, StudentGpaReport } from "../types/gpa";
import "./GpaPage.css";

function formatGpa(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return "—";
  return val.toFixed(2);
}

function GpaLineChart({ semesters }: { semesters: GpaSemesterSummary[] }) {
  const graded = semesters.filter(
    (s) => s.semesterGpa !== null || s.cumulativeGpa !== null
  );

  if (graded.length === 0) {
    return (
      <div className="empty-state">
        <p>No published semester grades yet. Your GPA trend will appear here.</p>
      </div>
    );
  }

  const width = 640;
  const height = 220;
  const padL = 44;
  const padR = 24;
  const padT = 20;
  const padB = 42;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const getX = (index: number) => {
    if (graded.length === 1) return padL + plotW / 2;
    return padL + (index / (graded.length - 1)) * plotW;
  };
  const getY = (gpa: number) => padT + ((4 - Math.max(0, Math.min(4, gpa))) / 4) * plotH;

  const semPoints = graded
    .map((s, i) => (s.semesterGpa !== null ? `${getX(i)},${getY(s.semesterGpa)}` : null))
    .filter(Boolean)
    .join(" ");

  const cgpaPoints = graded
    .map((s, i) => (s.cumulativeGpa !== null ? `${getX(i)},${getY(s.cumulativeGpa)}` : null))
    .filter(Boolean)
    .join(" ");

  const ticks = [0, 1, 2, 3, 4];

  return (
    <div className="gpa-chart-wrap">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="gpa-chart-svg"
        role="img"
        aria-label="Semester GPA and Cumulative GPA trend chart"
      >
        {ticks.map((tick) => {
          const y = getY(tick);
          return (
            <g key={tick}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke="var(--border-subtle)"
                strokeDasharray={tick === 0 ? undefined : "4 4"}
              />
              <text
                x={padL - 10}
                y={y + 4}
                textAnchor="end"
                fontSize="11"
                fill="var(--ink-muted)"
              >
                {tick.toFixed(1)}
              </text>
            </g>
          );
        })}

        {graded.length > 1 && semPoints && (
          <polyline
            fill="none"
            stroke="var(--accent-brass)"
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
            points={semPoints}
          />
        )}

        {graded.length > 1 && cgpaPoints && (
          <polyline
            fill="none"
            stroke="var(--brand-primary)"
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
            points={cgpaPoints}
          />
        )}

        {graded.map((s, i) => {
          const x = getX(i);
          return (
            <g key={s.semesterId ?? `sem-${i}`}>
              {s.semesterGpa !== null && (
                <>
                  <circle
                    cx={x}
                    cy={getY(s.semesterGpa)}
                    r="5"
                    fill="var(--accent-brass)"
                    stroke="var(--bg-surface)"
                    strokeWidth="2"
                  />
                  <text
                    x={x}
                    y={getY(s.semesterGpa) - 10}
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight="600"
                    fill="var(--accent-brass)"
                  >
                    {s.semesterGpa.toFixed(2)}
                  </text>
                </>
              )}
              {s.cumulativeGpa !== null && (
                <circle
                  cx={x}
                  cy={getY(s.cumulativeGpa)}
                  r="4.5"
                  fill="var(--brand-primary)"
                  stroke="var(--bg-surface)"
                  strokeWidth="2"
                />
              )}
              <text
                x={x}
                y={height - 14}
                textAnchor="middle"
                fontSize="11"
                fill="var(--ink-secondary)"
              >
                {s.semesterName.length > 14
                  ? `${s.semesterName.slice(0, 12)}…`
                  : s.semesterName}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="gpa-chart-legend">
        <span className="gpa-legend-item">
          <span className="gpa-legend-swatch" style={{ background: "var(--accent-brass)" }} />
          Semester GPA
        </span>
        <span className="gpa-legend-item">
          <span className="gpa-legend-swatch" style={{ background: "var(--brand-primary)" }} />
          Cumulative GPA (CGPA)
        </span>
      </div>
    </div>
  );
}

function GpaPage() {
  const { user } = useAuth();
  const username = user?.fullName || "Student";

  const [report, setReport] = useState<StudentGpaReport | null>(null);
  const [selectedSemKey, setSelectedSemKey] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getMyGpaReport()
      .then((data) => {
        if (cancelled) return;
        setReport(data);
        if (data.currentSemesterId !== null) {
          setSelectedSemKey(String(data.currentSemesterId));
        } else if (data.semesters.length > 0) {
          const last = data.semesters[data.semesters.length - 1];
          setSelectedSemKey(last.semesterId !== null ? String(last.semesterId) : "unassigned");
        }
      })
      .catch(() => {
        if (!cancelled) setError("Failed to load GPA report.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedSemester = useMemo(() => {
    if (!report || report.semesters.length === 0) return null;
    return (
      report.semesters.find((s) =>
        s.semesterId !== null
          ? String(s.semesterId) === selectedSemKey
          : selectedSemKey === "unassigned"
      ) || report.semesters[report.semesters.length - 1]
    );
  }, [report, selectedSemKey]);

  const cgpaPercent =
    report?.cumulativeGpa !== null && report?.cumulativeGpa !== undefined
      ? Math.max(0, Math.min(100, (report.cumulativeGpa / 4) * 100))
      : 0;

  return (
    <MainLayout role="STUDENT" username={username}>
      <div className="page-container gpa-page">
        <header className="page-header">
          <div className="page-header-copy">
            <h1 className="page-title">GPA &amp; Academic Performance</h1>
            <p className="page-subtitle">
              Track your semester GPA, cumulative GPA (CGPA), completed credits,
              and official published course grades.
            </p>
          </div>
        </header>

        {loading ? (
          <LoadingSpinner message="Calculating GPA report..." />
        ) : error ? (
          <div className="alert alert-error">{error}</div>
        ) : report ? (
          <>
            {/* Prominent KPI Cards */}
            <section className="gpa-kpi-grid" aria-label="GPA summary metrics">
              <div className="gpa-kpi-card highlight">
                <span className="gpa-kpi-label">Cumulative GPA (CGPA)</span>
                <span className="gpa-kpi-value brand">
                  {formatGpa(report.cumulativeGpa)}
                </span>
                <span className="gpa-kpi-note">Out of 4.00 scale</span>
              </div>

              <div className="gpa-kpi-card">
                <span className="gpa-kpi-label">Current Semester GPA</span>
                <span className="gpa-kpi-value brass">
                  {formatGpa(report.currentSemesterGpa)}
                </span>
                <span className="gpa-kpi-note">
                  {report.currentSemesterName || "No active term"}
                </span>
              </div>

              <div className="gpa-kpi-card">
                <span className="gpa-kpi-label">Completed Credits</span>
                <span className="gpa-kpi-value">{report.totalCompletedCredits}</span>
                <span className="gpa-kpi-note">Passed credit hours</span>
              </div>

              <div className="gpa-kpi-card">
                <span className="gpa-kpi-label">Registered Credits</span>
                <span className="gpa-kpi-value">{report.totalRegisteredCredits}</span>
                <span className="gpa-kpi-note">Across all terms</span>
              </div>

              <div className="gpa-kpi-card">
                <span className="gpa-kpi-label">Completed Courses</span>
                <span className="gpa-kpi-value">{report.completedCoursesCount}</span>
                <span className="gpa-kpi-note">With published passing grades</span>
              </div>

              <div className="gpa-kpi-card">
                <span className="gpa-kpi-label">Academic Standing</span>
                <span className={`standing-pill ${report.academicStanding.tone}`}>
                  {report.academicStanding.label}
                </span>
                <span className="gpa-kpi-note">
                  Based on CGPA thresholds
                </span>
              </div>
            </section>

            {/* Progress Indicator (0.00 - 4.00) */}
            <Card
              title="GPA Progress (0.00 – 4.00)"
              subtitle="Visual indicator of your current Cumulative GPA against institutional standing thresholds."
            >
              <div className="gpa-meter">
                <div className="gpa-meter-header">
                  <span>
                    Current CGPA: <strong>{formatGpa(report.cumulativeGpa)}</strong> / 4.00
                  </span>
                  <span>
                    Total Quality Points: <strong>{report.totalQualityPoints.toFixed(2)}</strong>
                  </span>
                </div>

                <div className="gpa-meter-track">
                  <div
                    className="gpa-meter-fill"
                    style={{ width: `${cgpaPercent}%` }}
                  />
                  {[2.0, 3.0, 3.5].map((mark) => (
                    <span
                      key={mark}
                      className="gpa-meter-marker"
                      style={{ left: `${(mark / 4) * 100}%` }}
                      title={`Threshold: ${mark.toFixed(2)}`}
                    />
                  ))}
                </div>

                <div className="gpa-meter-scale">
                  <span style={{ left: "0%" }}>0.0</span>
                  <span style={{ left: "50%" }}>2.0</span>
                  <span style={{ left: "75%" }}>3.0</span>
                  <span style={{ left: "87.5%" }}>3.5</span>
                  <span style={{ left: "100%", transform: "translateX(-100%)" }}>4.0</span>
                </div>
              </div>
            </Card>

            {/* Line Chart + Academic History */}
            <div className="gpa-two-col">
              <Card
                title="GPA Trend Over Time"
                subtitle="Compare your semester-by-semester GPA against your running Cumulative GPA."
              >
                <GpaLineChart semesters={report.semesters} />
              </Card>

              <Card
                title="Academic Performance History"
                subtitle="Click any semester to inspect its detailed course grades below."
              >
                {report.semesters.length === 0 ? (
                  <div className="empty-state">
                    <p>No enrolled semesters found yet.</p>
                  </div>
                ) : (
                  <div className="data-table-wrapper">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Semester</th>
                          <th>Credits</th>
                          <th>Sem GPA</th>
                          <th>CGPA</th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.semesters.map((sem) => {
                          const key =
                            sem.semesterId !== null ? String(sem.semesterId) : "unassigned";
                          const isSelected = selectedSemKey === key;
                          return (
                            <tr
                              key={key}
                              className={`gpa-history-row ${isSelected ? "selected" : ""}`}
                              onClick={() => setSelectedSemKey(key)}
                            >
                              <td>
                                <strong>{sem.semesterName}</strong>
                                {sem.isActive && (
                                  <span
                                    className="badge badge-code"
                                    style={{ marginLeft: 8 }}
                                  >
                                    Current
                                  </span>
                                )}
                              </td>
                              <td>{sem.totalCreditHours}</td>
                              <td>{formatGpa(sem.semesterGpa)}</td>
                              <td>
                                <strong>{formatGpa(sem.cumulativeGpa)}</strong>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            </div>

            {/* Selected Semester Detailed Table */}
            <Card
              title="Semester Course Grades"
              subtitle="Only officially published grades count toward your Semester GPA and CGPA."
            >
              {report.semesters.length === 0 ? (
                <div className="empty-state">
                  <p>No courses registered yet.</p>
                </div>
              ) : (
                <>
                  <div className="gpa-semester-controls">
                    <label htmlFor="gpa-sem-select" className="gpa-kpi-label">
                      Select Semester
                    </label>
                    <select
                      id="gpa-sem-select"
                      className="gpa-semester-select"
                      value={selectedSemKey}
                      onChange={(e) => setSelectedSemKey(e.target.value)}
                    >
                      {report.semesters.map((sem) => {
                        const key =
                          sem.semesterId !== null ? String(sem.semesterId) : "unassigned";
                        return (
                          <option key={key} value={key}>
                            {sem.semesterName} {sem.isActive ? "(Current)" : ""}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  {selectedSemester && (
                    <>
                      <div className="data-table-wrapper">
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>Course</th>
                              <th>Credit Hours</th>
                              <th>Numerical Grade</th>
                              <th>Letter Grade</th>
                              <th>Grade Points</th>
                              <th>Quality Points</th>
                              <th>Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {selectedSemester.courses.map((course) => (
                              <tr key={course.enrollmentId}>
                                <td>
                                  <strong>{course.courseCode}</strong> — {course.courseName}
                                </td>
                                <td>{course.creditHours}</td>
                                <td>
                                  {course.isGradePublished && course.numericalGrade !== null
                                    ? `${course.numericalGrade}%`
                                    : "Pending"}
                                </td>
                                <td>
                                  <span
                                    className={`gpa-grade-badge ${
                                      !course.isGradePublished
                                        ? "pending"
                                        : course.isFailed
                                          ? "fail"
                                          : ""
                                    }`}
                                  >
                                    {course.letterGrade ?? "—"}
                                  </span>
                                </td>
                                <td>
                                  {course.gradePoints !== null
                                    ? course.gradePoints.toFixed(1)
                                    : "—"}
                                </td>
                                <td>
                                  {course.qualityPoints !== null
                                    ? course.qualityPoints.toFixed(2)
                                    : "—"}
                                </td>
                                <td style={{ fontSize: "0.8rem", color: "var(--ink-muted)" }}>
                                  {course.excludedReason
                                    ? course.excludedReason
                                    : course.repeatStatus === "REPEAT_ACTIVE"
                                      ? "Included (latest/highest)"
                                      : course.repeatStatus === "REPEATED_COUNTED"
                                        ? "Included (repeat counted)"
                                        : "Included in GPA"}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <div className="gpa-totals-bar">
                        <span>
                          Total Credit Hours:{" "}
                          <strong>{selectedSemester.totalCreditHours}</strong>
                        </span>
                        <span>
                          Total Quality Points:{" "}
                          <strong>{selectedSemester.totalQualityPoints.toFixed(2)}</strong>
                        </span>
                        <span>
                          Semester GPA:{" "}
                          <strong>{formatGpa(selectedSemester.semesterGpa)}</strong>
                        </span>
                      </div>
                    </>
                  )}
                </>
              )}
            </Card>

            {/* Grading Scale & Policy Reference */}
            <Card
              title="Active Grading Scale & Policy"
              subtitle={`Minimum passing grade: ${report.policy.minPassingGrade}% · Repeated courses: ${report.policy.repeatPolicy.replace(/_/g, " ")} · Failed courses ${report.policy.includeFailedInGpa ? "included" : "excluded"} in GPA`}
            >
              <div className="gpa-scale-grid">
                {report.policy.gradingScale.map((band) => (
                  <div key={band.letter} className="gpa-scale-chip">
                    <div className="gpa-scale-chip-top">
                      <span>{band.letter}</span>
                      <span>{Number(band.points).toFixed(1)}</span>
                    </div>
                    <span className="gpa-scale-chip-range">
                      {band.minScore}–{Math.floor(band.maxScore * 100) / 100}%
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          </>
        ) : null}
      </div>
    </MainLayout>
  );
}

export default GpaPage;
