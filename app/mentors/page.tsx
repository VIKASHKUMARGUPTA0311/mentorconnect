"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Mentor = {
  id: string;
  full_name: string;
  email: string;
  role: string;
  skills?: string;
  experience?: string;
  bio?: string;
};

function getErrorMessage(err: unknown): string {
  if (err && typeof err === "object") {
    const error = err as {
      message?: string;
      code?: string;
      details?: string;
      hint?: string;
    };

    return [
      error.message || "Unknown error",
      error.code ? `Code: ${error.code}` : "",
      error.details ? `Details: ${error.details}` : "",
      error.hint ? `Hint: ${error.hint}` : "",
    ].filter(Boolean).join(" | ");
  }

  return String(err);
}

export default function MentorsPage() {
  const [mentors, setMentors] = useState<Mentor[]>([]);
  const [sentRequests, setSentRequests] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    async function loadMentors() {
      try {
        setError("");

        const { data: authData, error: authError } =
          await supabase.auth.getUser();

        if (authError) throw authError;

        if (!authData.user) {
          window.location.href = "/login";
          return;
        }

        const user = authData.user;

        const { data: profile, error: profileError } =
          await supabase
            .from("profiles")
            .select("role")
            .eq("id", user.id)
            .single();

        if (profileError) throw profileError;

        if (profile.role !== "student") {
          window.location.href = "/mentor-dashboard";
          return;
        }

        const { data: mentorData, error: mentorError } =
          await supabase
            .from("profiles")
            .select("id, full_name, email, role, skills, experience, bio")
            .eq("role", "mentor")
            .order("full_name");

        if (mentorError) throw mentorError;

        const { data: requests, error: requestError } =
          await supabase
            .from("mentor_requests")
            .select("mentor_id")
            .eq("student_id", user.id);

        if (requestError) throw requestError;

        setMentors(mentorData || []);

        setSentRequests(
          (requests || []).map((request) => request.mentor_id)
        );

      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    }

    loadMentors();
  }, []);

  async function sendRequest(mentor: Mentor) {
    setError("");
    setMessage("");
    setSendingId(mentor.id);

    try {
      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError) throw authError;

      if (!authData.user) {
        throw new Error("Please login again.");
      }

      if (sentRequests.includes(mentor.id)) {
        setMessage("You have already sent a request.");
        return;
      }

      const { error: insertError } = await supabase
        .from("mentor_requests")
        .insert({
          student_id: authData.user.id,
          mentor_id: mentor.id,
          status: "pending",
        });

      if (insertError) throw insertError;

      setSentRequests((previous) => [...previous, mentor.id]);
      setMessage("Mentorship request sent successfully!");

    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSendingId(null);
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-950 text-white flex items-center justify-center">
        Loading mentors...
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-950 p-8 text-white">
      <div className="max-w-7xl mx-auto">

        <button
          onClick={() => window.location.href = "/dashboard"}
          className="mb-6 bg-slate-700 px-5 py-2 rounded-lg hover:bg-slate-600"
        >
          ← Back to Dashboard
        </button>

        <h1 className="text-3xl font-bold text-blue-400 mb-3">
          Find Your Mentor
        </h1>

        <p className="text-slate-300 mb-8">
          Connect with experienced mentors and grow your skills.
        </p>

        {error && (
          <div className="bg-red-900/40 border border-red-500 text-red-300 p-4 rounded-lg mb-5 break-words">
            <strong>Exact Error:</strong>
            <p className="mt-2">{error}</p>
          </div>
        )}

        {message && (
          <div className="bg-green-900/40 border border-green-500 text-green-300 p-4 rounded-lg mb-5">
            {message}
          </div>
        )}

        {mentors.length === 0 ? (
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-8 text-center">
            No mentors registered yet.
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {mentors.map((mentor) => {
              const alreadySent = sentRequests.includes(mentor.id);

              return (
                <div
                  key={mentor.id}
                  className="bg-slate-800 border border-slate-700 rounded-xl p-6"
                >
                  <div className="text-4xl mb-4">👨‍🏫</div>

                  <h2 className="text-xl font-bold">
                    {mentor.full_name}
                  </h2>

                  <p className="text-slate-400 mt-2 break-all">
                    {mentor.email}
                  </p>

                  <p className="text-blue-400 mt-3">
                    Professional Mentor
                  </p>

                  {mentor.skills && (
                    <p className="text-slate-300 mt-3">
                      <strong>Skills:</strong> {mentor.skills}
                    </p>
                  )}

                  {mentor.experience && (
                    <p className="text-slate-300 mt-2">
                      <strong>Experience:</strong> {mentor.experience}
                    </p>
                  )}

                  {mentor.bio && (
                    <p className="text-slate-400 mt-3">
                      {mentor.bio}
                    </p>
                  )}

                  <button
                    onClick={() => sendRequest(mentor)}
                    disabled={alreadySent || sendingId === mentor.id}
                    className="mt-5 w-full bg-blue-600 hover:bg-blue-700 disabled:bg-green-600 text-white p-3 rounded-lg"
                  >
                    {sendingId === mentor.id
                      ? "Sending..."
                      : alreadySent
                      ? "Request Sent ✓"
                      : "Send Request"}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}