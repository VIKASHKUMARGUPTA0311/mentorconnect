"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Session = {
  id: number;
  mentor_id: string;
  student_id: string;
  topic: string;
  session_date: string;
  session_time: string;
  meeting_link: string;
  status: string;
  mentorName: string;
  mentorEmail: string;
};

export default function MySessionsPage() {
  const router = useRouter();

  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadSessions() {
      try {
        setError("");

        const { data: authData, error: authError } =
          await supabase.auth.getUser();

        if (authError) throw authError;

        if (!authData.user) {
          router.replace("/login");
          return;
        }

        const student = authData.user;

        const { data: profile, error: profileError } =
          await supabase
            .from("profiles")
            .select("role")
            .eq("id", student.id)
            .single();

        if (profileError) throw profileError;

        if (profile.role !== "student") {
          router.replace("/mentor-dashboard");
          return;
        }

        // Fetch sessions for logged-in student
        const { data: sessionData, error: sessionError } =
          await supabase
            .from("sessions")
            .select(
              "id, mentor_id, student_id, topic, session_date, session_time, meeting_link, status"
            )
            .eq("student_id", student.id)
            .order("created_at", { ascending: false });

        if (sessionError) throw sessionError;

        const mentorIds = [
          ...new Set((sessionData || []).map((s) => s.mentor_id))
        ];

        let mentorProfiles: {
          id: string;
          full_name: string;
          email: string;
        }[] = [];

        if (mentorIds.length > 0) {
          const { data, error: mentorError } = await supabase
            .from("profiles")
            .select("id, full_name, email")
            .in("id", mentorIds);

          if (mentorError) throw mentorError;

          mentorProfiles = data || [];
        }

        const formattedSessions: Session[] = (sessionData || []).map(
          (session) => {
            const mentor = mentorProfiles.find(
              (profile) => profile.id === session.mentor_id
            );

            return {
              ...session,
              mentorName: mentor?.full_name || "Mentor",
              mentorEmail: mentor?.email || "Email not available",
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

    loadSessions();
  }, [router]);

  function joinLiveCoding(sessionId: number) {
    router.push(
      `/live-session?sessionId=session-${sessionId}`
    );
  }

  return (
    <main className="min-h-screen bg-slate-950 text-white p-8">
      <div className="max-w-4xl mx-auto">

        <button
          onClick={() => router.push("/dashboard")}
          className="mb-6 bg-slate-700 px-5 py-2 rounded-lg hover:bg-slate-600"
        >
          ← Back to Dashboard
        </button>

        <h1 className="text-3xl font-bold text-blue-400">
          My Sessions 📅
        </h1>

        <p className="text-slate-400 mt-2 mb-8">
          View your scheduled mentorship sessions.
        </p>

        {loading ? (
          <p className="text-slate-400">
            Loading sessions...
          </p>
        ) : error ? (
          <div className="bg-red-900/40 border border-red-500 text-red-300 p-4 rounded-lg break-words">
            <strong>Error:</strong> {error}
          </div>
        ) : sessions.length === 0 ? (
          <div className="bg-slate-900 p-8 rounded-2xl border border-slate-700 text-center">
            <div className="text-5xl mb-4">📅</div>

            <h2 className="text-xl font-bold">
              No Sessions Yet
            </h2>

            <p className="text-slate-400 mt-2">
              Your mentor has not scheduled any sessions for you yet.
            </p>

            <button
              onClick={() => router.push("/mentors")}
              className="mt-5 bg-blue-600 px-5 py-2 rounded-lg hover:bg-blue-700"
            >
              Find a Mentor
            </button>
          </div>
        ) : (
          <div className="grid gap-5">

            {sessions.map((session) => (
              <div
                key={session.id}
                className="bg-slate-900 p-6 rounded-2xl border border-slate-700"
              >
                <h2 className="text-2xl font-bold text-white">
                  {session.topic}
                </h2>

                <div className="mt-4 space-y-2 text-slate-300">

                  <p>
                    <span className="font-semibold text-blue-300">
                      Mentor:
                    </span>{" "}
                    {session.mentorName}
                  </p>

                  <p>
                    <span className="font-semibold text-blue-300">
                      Email:
                    </span>{" "}
                    {session.mentorEmail}
                  </p>

                  <p>
                    <span className="font-semibold text-blue-300">
                      Date:
                    </span>{" "}
                    {session.session_date}
                  </p>

                  <p>
                    <span className="font-semibold text-blue-300">
                      Time:
                    </span>{" "}
                    {session.session_time}
                  </p>

                  <p>
                    <span className="font-semibold text-blue-300">
                      Status:
                    </span>{" "}
                    <span className="text-green-400">
                      {session.status}
                    </span>
                  </p>

                </div>

                {session.meeting_link && (
                  <a
                    href={session.meeting_link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block mt-5 bg-slate-700 px-5 py-2 rounded-lg hover:bg-slate-600"
                  >
                    Join Meeting
                  </a>
                )}

                <button
                  onClick={() => joinLiveCoding(session.id)}
                  className="mt-5 w-full bg-blue-600 px-5 py-3 rounded-lg font-semibold hover:bg-blue-700"
                >
                  💻 Join Live Coding
                </button>

              </div>
            ))}

          </div>
        )}

      </div>
    </main>
  );
}