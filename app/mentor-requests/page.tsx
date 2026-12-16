"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Request = {
  id: number;
  student_id: string;
  mentor_id: string;
  status: string;
  created_at: string;
  studentName: string;
  studentEmail: string;
};

export default function MentorRequestsPage() {
  const router = useRouter();

  const [requests, setRequests] = useState<Request[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    async function loadRequests() {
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

        const { data: requestData, error: requestError } =
          await supabase
            .from("mentor_requests")
            .select("id, student_id, mentor_id, status, created_at")
            .eq("mentor_id", mentor.id)
            .order("created_at", { ascending: false });

        if (requestError) throw requestError;

        const studentIds = [
          ...new Set((requestData || []).map((r) => r.student_id))
        ];

        let studentProfiles: {
          id: string;
          full_name: string;
          email: string;
        }[] = [];

        if (studentIds.length > 0) {
          const { data, error: studentsError } = await supabase
            .from("profiles")
            .select("id, full_name, email")
            .in("id", studentIds);

          if (studentsError) throw studentsError;

          studentProfiles = data || [];
        }

        const formattedRequests: Request[] = (requestData || []).map(
          (request) => {
            const student = studentProfiles.find(
              (profile) => profile.id === request.student_id
            );

            return {
              ...request,
              studentName: student?.full_name || "Student",
              studentEmail: student?.email || "Email not available",
            };
          }
        );

        setRequests(formattedRequests);

      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Unable to load requests."
        );
      } finally {
        setLoading(false);
      }
    }

    loadRequests();
  }, [router]);

  async function updateStatus(id: number, status: "accepted" | "rejected") {
    setError("");
    setMessage("");
    setUpdatingId(id);

    try {
      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError) throw authError;

      if (!authData.user) {
        throw new Error("Please login again.");
      }

      const { data, error: updateError } = await supabase
        .from("mentor_requests")
        .update({ status })
        .eq("id", id)
        .eq("mentor_id", authData.user.id)
        .eq("status", "pending")
        .select("id, status")
        .maybeSingle();

      if (updateError) throw updateError;

      if (!data) {
        throw new Error(
          "Request was not updated. It may already have been processed or permission is missing."
        );
      }

      setRequests((previous) =>
        previous.map((request) =>
          request.id === id
            ? { ...request, status: data.status }
            : request
        )
      );

      setMessage(
        status === "accepted"
          ? "Student request accepted successfully!"
          : "Student request rejected successfully!"
      );

    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update request."
      );
    } finally {
      setUpdatingId(null);
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-950 text-white flex items-center justify-center">
        Loading student requests...
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-950 p-8 text-white">
      <div className="max-w-7xl mx-auto">

        <button
          onClick={() => router.push("/mentor-dashboard")}
          className="mb-6 bg-slate-700 px-5 py-2 rounded-lg hover:bg-slate-600"
        >
          ← Back to Dashboard
        </button>

        <h1 className="text-3xl font-bold text-blue-400 mb-3">
          Student Requests
        </h1>

        <p className="text-slate-300 mb-8">
          Manage your mentorship requests.
        </p>

        {error && (
          <div className="bg-red-900/40 border border-red-500 text-red-300 p-4 rounded-lg mb-5 break-words">
            {error}
          </div>
        )}

        {message && (
          <div className="bg-green-900/40 border border-green-500 text-green-300 p-4 rounded-lg mb-5">
            {message}
          </div>
        )}

        {requests.length === 0 ? (
          <div className="bg-slate-800 p-8 rounded-xl text-center">
            <p className="text-white text-lg">
              No student requests available.
            </p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">

            {requests.map((request) => (
              <div
                key={request.id}
                className="bg-slate-800 border border-slate-700 rounded-xl p-6"
              >
                <div className="text-4xl mb-4">🎓</div>

                <h2 className="text-xl font-bold">
                  {request.studentName}
                </h2>

                <p className="text-slate-400 mt-2 break-all">
                  {request.studentEmail}
                </p>

                <p className="text-slate-400 mt-2">
                  Date: {new Date(request.created_at).toLocaleDateString()}
                </p>

                <p className="text-blue-400 mt-3">
                  Status: {request.status}
                </p>

                {request.status === "pending" && (
                  <div className="flex gap-3 mt-5">

                    <button
                      onClick={() => updateStatus(request.id, "accepted")}
                      disabled={updatingId === request.id}
                      className="flex-1 bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white p-2 rounded-lg"
                    >
                      {updatingId === request.id ? "Updating..." : "Accept"}
                    </button>

                    <button
                      onClick={() => updateStatus(request.id, "rejected")}
                      disabled={updatingId === request.id}
                      className="flex-1 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white p-2 rounded-lg"
                    >
                      {updatingId === request.id ? "Updating..." : "Reject"}
                    </button>

                  </div>
                )}

              </div>
            ))}

          </div>
        )}
      </div>
    </main>
  );
}