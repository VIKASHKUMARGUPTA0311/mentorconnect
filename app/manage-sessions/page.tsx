"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Student = {
  id: string;
  studentName: string;
  studentEmail: string;
};

type Session = {
  id: number;
  mentor_id: string;
  student_id: string;
  topic: string;
  session_date: string;
  session_time: string;
  meeting_link: string;
  status: string;
  studentName: string;
  studentEmail: string;
};

export default function ManageSessionsPage() {
  const router = useRouter();

  const [students, setStudents] = useState<Student[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    async function loadData() {
      try {
        setError("");

        const { data: authData, error: authError } =
          await supabase.auth.getUser();

        if (authError) throw authError;

        if (!authData.user) {
          router.replace("/login");
          return;
        }

        const mentor = authData.user;

        const { data: profile, error: profileError } =
          await supabase
            .from("profiles")
            .select("role")
            .eq("id", mentor.id)
            .single();

        if (profileError) throw profileError;

        if (profile.role !== "mentor") {
          router.replace("/dashboard");
          return;
        }

        const { data: requests, error: requestError } =
          await supabase
            .from("mentor_requests")
            .select("student_id")
            .eq("mentor_id", mentor.id)
            .eq("status", "accepted");

        if (requestError) throw requestError;

        const studentIds = [
          ...new Set((requests || []).map((r) => r.student_id)),
        ];

        let studentList: Student[] = [];

        if (studentIds.length > 0) {
          const { data: profiles, error: studentsError } =
            await supabase
              .from("profiles")
              .select("id, full_name, email")
              .in("id", studentIds);

          if (studentsError) throw studentsError;

          studentList = (profiles || []).map((student) => ({
            id: student.id,
            studentName: student.full_name || "Student",
            studentEmail: student.email || "",
          }));
        }

        setStudents(studentList);

        const { data: sessionData, error: sessionError } =
          await supabase
            .from("sessions")
            .select(
              "id, mentor_id, student_id, topic, session_date, session_time, meeting_link, status"
            )
            .eq("mentor_id", mentor.id)
            .order("created_at", { ascending: false });

        if (sessionError) throw sessionError;

        const formattedSessions: Session[] = (sessionData || []).map(
          (session) => {
            const student = studentList.find(
              (item) => item.id === session.student_id
            );

            return {
              ...session,
              studentName: student?.studentName || "Student",
              studentEmail: student?.studentEmail || "",
            };
          }
        );

        setSessions(formattedSessions);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Unable to load sessions."
        );
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [router]);

  async function handleSchedule(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    // Form reference ko await se pehle save kar rahe hain
    const formElement = e.currentTarget;
    const form = new FormData(formElement);

    setError("");
    setMessage("");
    setSaving(true);

    const studentId = String(form.get("studentId") || "");
    const topic = String(form.get("topic") || "").trim();
    const date = String(form.get("date") || "");
    const time = String(form.get("time") || "");
    const meetingLink = String(form.get("meetingLink") || "").trim();

    try {
      const student = students.find(
        (item) => item.id === studentId
      );

      if (!student) {
        throw new Error("Please select a valid student.");
      }

      if (!topic || !date || !time) {
        throw new Error("Please fill all required fields.");
      }

      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError) throw authError;

      if (!authData.user) {
        throw new Error("Please login again.");
      }

      const mentor = authData.user;

      const { data: newSession, error: insertError } =
        await supabase
          .from("sessions")
          .insert({
            mentor_id: mentor.id,
            student_id: student.id,
            topic,
            session_date: date,
            session_time: time,
            meeting_link: meetingLink,
            status: "scheduled",
          })
          .select(
            "id, mentor_id, student_id, topic, session_date, session_time, meeting_link, status"
          )
          .single();

      if (insertError) throw insertError;

      const formattedSession: Session = {
        ...newSession,
        studentName: student.studentName,
        studentEmail: student.studentEmail,
      };

      setSessions((previous) => [
        formattedSession,
        ...previous,
      ]);

      // Fixed: saved form reference reset
      formElement.reset();

      setMessage("Session scheduled successfully!");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to schedule session."
      );
    } finally {
      setSaving(false);
    }
  }

  function joinLiveCoding(sessionId: number) {
    router.push(
      `/live-session?sessionId=session-${sessionId}`
    );
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-950 text-white flex items-center justify-center">
        Loading sessions...
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-950 text-white p-8">
      <div className="max-w-4xl mx-auto">

        <button
          onClick={() => router.push("/mentor-dashboard")}
          className="mb-6 bg-slate-700 px-4 py-2 rounded-lg hover:bg-slate-600"
        >
          ← Back to Dashboard
        </button>

        <h1 className="text-3xl font-bold text-blue-400">
          Manage Sessions
        </h1>

        <p className="text-slate-400 mt-2 mb-8">
          Schedule mentorship sessions with your students.
        </p>

        {error && (
          <div className="bg-red-900/40 border border-red-500 text-red-300 p-4 rounded-lg mb-5 break-words">
            <strong>Error:</strong> {error}
          </div>
        )}

        {message && (
          <div className="bg-green-900/40 border border-green-500 text-green-300 p-4 rounded-lg mb-5">
            {message}
          </div>
        )}

        <div className="bg-slate-900 p-6 rounded-2xl border border-slate-700">

          <h2 className="text-xl font-bold mb-5">
            Schedule a New Session
          </h2>

          {students.length === 0 ? (
            <p className="text-yellow-400">
              No accepted students available. Accept a student request first.
            </p>
          ) : (
            <form
              onSubmit={handleSchedule}
              className="space-y-4"
            >

              <div>
                <label className="block mb-2">
                  Select Student
                </label>

                <select
                  name="studentId"
                  required
                  defaultValue=""
                  className="w-full p-3 rounded-lg bg-slate-800 border border-slate-600"
                >
                  <option value="" disabled>
                    Choose a student
                  </option>

                  {students.map((student) => (
                    <option key={student.id} value={student.id}>
                      {student.studentName} - {student.studentEmail}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block mb-2">
                  Session Topic
                </label>

                <input
                  type="text"
                  name="topic"
                  placeholder="Example: Java Programming"
                  required
                  className="w-full p-3 rounded-lg bg-slate-800 border border-slate-600"
                />
              </div>

              <div>
                <label className="block mb-2">
                  Session Date
                </label>

                <input
                  type="date"
                  name="date"
                  min={new Date().toLocaleDateString("en-CA")}
                  required
                  className="w-full p-3 rounded-lg bg-slate-800 border border-slate-600"
                />
              </div>

              <div>
                <label className="block mb-2">
                  Session Time
                </label>

                <input
                  type="time"
                  name="time"
                  required
                  className="w-full p-3 rounded-lg bg-slate-800 border border-slate-600"
                />
              </div>

              <div>
                <label className="block mb-2">
                  Meeting Link
                </label>

                <input
                  type="url"
                  name="meetingLink"
                  placeholder="https://meet.google.com/..."
                  className="w-full p-3 rounded-lg bg-slate-800 border border-slate-600"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full bg-blue-600 p-3 rounded-lg font-semibold hover:bg-blue-700 disabled:opacity-50"
              >
                {saving ? "Scheduling..." : "Schedule Session"}
              </button>

            </form>
          )}
        </div>

        <div className="mt-10">

          <h2 className="text-2xl font-bold mb-5">
            Scheduled Sessions
          </h2>

          {sessions.length === 0 ? (
            <p className="text-slate-400">
              No sessions scheduled yet.
            </p>
          ) : (
            <div className="space-y-4">

              {sessions.map((session) => (
                <div
                  key={session.id}
                  className="bg-slate-900 p-5 rounded-xl border border-slate-700"
                >
                  <h3 className="text-xl font-bold">
                    {session.topic}
                  </h3>

                  <p className="text-slate-300 mt-2">
                    Student: {session.studentName}
                  </p>

                  <p className="text-slate-400">
                    Email: {session.studentEmail}
                  </p>

                  <p className="text-slate-400 mt-2">
                    Date: {session.session_date}
                  </p>

                  <p className="text-slate-400">
                    Time: {session.session_time}
                  </p>

                  {session.meeting_link && (
                    <a
                      href={session.meeting_link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-block mt-3 text-blue-400 underline"
                    >
                      Join Meeting
                    </a>
                  )}

                  <p className="text-green-400 mt-3">
                    Status: {session.status}
                  </p>

                  <button
                    onClick={() => joinLiveCoding(session.id)}
                    className="mt-4 w-full bg-blue-600 hover:bg-blue-700 p-3 rounded-lg font-semibold"
                  >
                    💻 Join Live Coding
                  </button>

                </div>
              ))}

            </div>
          )}

        </div>
      </div>
    </main>
  );
}