"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function ProfilePage() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("");
  const [skills, setSkills] = useState("");
  const [experience, setExperience] = useState("");
  const [bio, setBio] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    async function loadProfile() {
      try {
        const { data: authData, error: authError } =
          await supabase.auth.getUser();

        if (authError || !authData.user) {
          router.replace("/login");
          return;
        }

        const user = authData.user;

        const { data: profile, error: profileError } =
          await supabase
            .from("profiles")
            .select("*")
            .eq("id", user.id)
            .single();

        if (profileError) {
          throw profileError;
        }

        setName(profile.full_name || "");
        setEmail(profile.email || user.email || "");
        setRole(profile.role || "");
        setSkills(profile.skills || "");
        setExperience(profile.experience || "");
        setBio(profile.bio || "");

        localStorage.setItem(
          "loggedInUser",
          JSON.stringify({
            id: user.id,
            name: profile.full_name,
            email: profile.email,
            role: profile.role,
          })
        );

      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load profile."
        );
      } finally {
        setLoading(false);
      }
    }

    loadProfile();
  }, [router]);

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setError("");
    setSuccess("");
    setSaving(true);

    try {
      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError || !authData.user) {
        throw new Error("Please login again.");
      }

      const user = authData.user;

      const { error: updateError } = await supabase
        .from("profiles")
        .update({
          full_name: name.trim(),
          skills: skills.trim(),
          experience: experience.trim(),
          bio: bio.trim(),
        })
        .eq("id", user.id);

      if (updateError) {
        throw updateError;
      }

      localStorage.setItem(
        "loggedInUser",
        JSON.stringify({
          id: user.id,
          name: name.trim(),
          email,
          role,
        })
      );

      setSuccess("Profile updated successfully!");

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save profile."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-950 text-white flex items-center justify-center">
        Loading profile...
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-950 text-white p-6">
      <div className="max-w-3xl mx-auto">

        <button
          onClick={() =>
            router.push(
              role === "mentor"
                ? "/mentor-dashboard"
                : "/dashboard"
            )
          }
          className="mb-6 bg-slate-700 px-5 py-2 rounded-lg hover:bg-slate-600"
        >
          ← Back to Dashboard
        </button>

        <h1 className="text-3xl font-bold text-blue-400">
          My Profile 👤
        </h1>

        <p className="text-slate-400 mt-2 mb-8">
          View and update your profile information.
        </p>

        <form
          onSubmit={handleSave}
          className="bg-slate-900 p-7 rounded-2xl border border-slate-700 space-y-5"
        >

          <div>
            <label className="block mb-2 font-semibold">
              Full Name
            </label>

            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full p-3 rounded-lg bg-slate-800 border border-slate-600"
            />
          </div>

          <div>
            <label className="block mb-2 font-semibold">
              Email Address
            </label>

            <input
              type="email"
              value={email}
              readOnly
              className="w-full p-3 rounded-lg bg-slate-800 border border-slate-600 text-slate-400"
            />
          </div>

          <div>
            <label className="block mb-2 font-semibold">
              Account Type
            </label>

            <input
              type="text"
              value={role}
              readOnly
              className="w-full p-3 rounded-lg bg-slate-800 border border-slate-600 text-slate-400"
            />
          </div>

          <div>
            <label className="block mb-2 font-semibold">
              Skills
            </label>

            <input
              type="text"
              value={skills}
              onChange={(e) => setSkills(e.target.value)}
              placeholder="Example: Java, React, Python"
              className="w-full p-3 rounded-lg bg-slate-800 border border-slate-600"
            />
          </div>

          <div>
            <label className="block mb-2 font-semibold">
              Experience
            </label>

            <input
              type="text"
              value={experience}
              onChange={(e) => setExperience(e.target.value)}
              placeholder="Example: 2 years"
              className="w-full p-3 rounded-lg bg-slate-800 border border-slate-600"
            />
          </div>

          <div>
            <label className="block mb-2 font-semibold">
              About Me
            </label>

            <textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Write something about yourself..."
              rows={4}
              className="w-full p-3 rounded-lg bg-slate-800 border border-slate-600"
            />
          </div>

          {error && (
            <p className="text-red-400 text-sm break-words">
              {error}
            </p>
          )}

          {success && (
            <p className="text-green-400 text-sm">
              {success}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full bg-blue-600 p-3 rounded-lg font-semibold hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Profile"}
          </button>

        </form>
      </div>
    </main>
  );
}