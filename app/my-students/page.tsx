"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Student = {
  id: string;
  full_name: string;
  email: string;
  skills: string;
  experience: string;
  bio: string;
  requestDate: string;
};

export default function MyStudentsPage() {
  const router = useRouter();

  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadStudents() {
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

        // Fetch accepted requests for this mentor
        const { data: requests, error: requestError } =
          await supabase
            .from("mentor_requests")
            .select("student_id, created_at")
            .eq("mentor_id", mentor.id)
            .eq("status", "accepted")
            .order("created_at", { ascending: false });

        if (requestError) throw requestError;

        const studentIds = [
          ...new Set((requests || []).map((request) => request.student_id))
        ];

        if (studentIds.length === 0) {
          setStudents([]);
          return;
        }

        // Fetch student profiles
        const { data: studentProfiles, error: studentsError } =
          await supabase
            .from("profiles")
            .select("id, full_name, email, skills, experience, bio")
            .in("id", studentIds);

        if (studentsError) throw studentsError;

        const formattedStudents: Student[] = (requests || []).map(
          (request) => {
            const student = (studentProfiles || []).find(
              (profile) => profile.id === request.student_id
            );

            return {
              id: request.student_id,
              full_name: student?.full_name || "Student",
              email: student?.email || "Email not available",
              skills: student?.skills || "",
              experience: student?.experience || "",
              bio: student?.bio || "",
              requestDate: new Date(
                request.created_at
              ).toLocaleDateString(),
            };
          }
        );

        setStudents(formattedStudents);

      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Unable to load students."
        );
      } finally {
        setLoading(false);
      }
    }

    loadStudents();
  }, [router]);

  if (loading) {
    return (
      <main className="min-h-screen bg-gray-100 flex items-center justify-center">
        Loading students...
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-100 p-8">
      <div className="max-w-7xl mx-auto">

        <button
          onClick={() => router.push("/mentor-dashboard")}
          className="mb-6 rounded-lg bg-gray-700 px-5 py-2 text-white hover:bg-gray-600"
        >
          ← Back to Dashboard
        </button>

        <h1 className="mb-2 text-3xl font-bold text-gray-800">
          My Students 🎓
        </h1>

        <p className="mb-8 text-gray-600">
          Students whose mentorship requests you have accepted.
        </p>

        {error && (
          <div className="mb-5 rounded-lg border border-red-400 bg-red-100 p-4 text-red-700 break-words">
            <strong>Error:</strong> {error}
          </div>
        )}

        {students.length === 0 ? (
          <div className="rounded-xl bg-white p-8 text-center shadow">
            <h2 className="text-xl font-semibold text-gray-700">
              No Students Yet
            </h2>

            <p className="mt-2 text-gray-500">
              Accepted student requests will appear here.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">

            {students.map((student, index) => (
              <div
                key={`${student.id}-${index}`}
                className="rounded-xl bg-white p-6 shadow"
              >
                <div className="mb-4 text-4xl">🎓</div>

                <h2 className="text-xl font-bold text-gray-800">
                  {student.full_name}
                </h2>

                <p className="mt-2 text-gray-600 break-all">
                  {student.email}
                </p>

                {student.skills && (
                  <p className="mt-3 text-gray-600">
                    <strong>Skills:</strong> {student.skills}
                  </p>
                )}

                {student.experience && (
                  <p className="mt-2 text-gray-600">
                    <strong>Experience:</strong> {student.experience}
                  </p>
                )}

                {student.bio && (
                  <p className="mt-2 text-gray-600">
                    <strong>About:</strong> {student.bio}
                  </p>
                )}

                <p className="mt-3 text-sm text-gray-500">
                  Request Date: {student.requestDate}
                </p>

                <p className="mt-3 font-semibold text-green-600">
                  Status: Accepted ✓
                </p>
              </div>
            ))}

          </div>
        )}
      </div>
    </main>
  );
}