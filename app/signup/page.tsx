"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function SignupPage() {
  const router = useRouter();

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSignup(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const form = new FormData(e.currentTarget);

    const name = String(form.get("name") || "").trim();
    const email = String(form.get("email") || "").trim().toLowerCase();
    const password = String(form.get("password") || "");
    const confirmPassword = String(form.get("confirmPassword") || "");
    const role = String(form.get("role") || "");

    if (!name || !email || !password) {
      setError("Please fill all required fields.");
      setLoading(false);
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match!");
      setLoading(false);
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      setLoading(false);
      return;
    }

    if (!["mentor", "student"].includes(role)) {
      setError("Please select a valid role.");
      setLoading(false);
      return;
    }

    try {
      // Create account using Supabase Auth
      const { data, error: signupError } =
        await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: name,
              role: role,
            },
          },
        });

      if (signupError) {
        throw signupError;
      }

      if (!data.user) {
        throw new Error("Account could not be created.");
      }

      // Save profile when an authenticated session exists.
      if (data.session) {
        const { error: profileError } = await supabase
          .from("profiles")
          .upsert(
            {
              id: data.user.id,
              full_name: name,
              email: email,
              role: role,
            },
            { onConflict: "id" }
          );

        if (profileError) {
          throw profileError;
        }
      }

      alert(
        "Account created! Please check your email and confirm your account before logging in."
      );

      router.push("/login");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md bg-slate-900 p-8 rounded-2xl border border-slate-700">

        <h1 className="text-3xl font-bold text-center text-blue-400">
          MentorConnect
        </h1>

        <h2 className="text-2xl font-bold text-white text-center mt-6">
          Create Account
        </h2>

        <p className="text-slate-400 text-center mt-2 mb-8">
          Start your mentorship journey today.
        </p>

        <form onSubmit={handleSignup} className="space-y-4">

          <div>
            <label className="block text-white mb-2">
              Full Name
            </label>

            <input
              name="name"
              type="text"
              required
              placeholder="Enter your full name"
              className="w-full p-3 rounded-lg bg-slate-800 border border-slate-700 text-white"
            />
          </div>

          <div>
            <label className="block text-white mb-2">
              Email Address
            </label>

            <input
              name="email"
              type="email"
              required
              placeholder="Enter your email"
              className="w-full p-3 rounded-lg bg-slate-800 border border-slate-700 text-white"
            />
          </div>

          <div>
            <label className="block text-white mb-2">
              Password
            </label>

            <input
              name="password"
              type="password"
              required
              minLength={6}
              placeholder="Create a password"
              className="w-full p-3 rounded-lg bg-slate-800 border border-slate-700 text-white"
            />
          </div>

          <div>
            <label className="block text-white mb-2">
              Confirm Password
            </label>

            <input
              name="confirmPassword"
              type="password"
              required
              placeholder="Confirm your password"
              className="w-full p-3 rounded-lg bg-slate-800 border border-slate-700 text-white"
            />
          </div>

          <div>
            <label className="block text-white mb-2">
              Register As
            </label>

            <select
              name="role"
              defaultValue="student"
              className="w-full p-3 rounded-lg bg-slate-800 border border-slate-700 text-white"
            >
              <option value="student">Student</option>
              <option value="mentor">Mentor</option>
            </select>
          </div>

          {error && (
            <p className="text-red-400 text-sm break-words">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold p-3 rounded-lg"
          >
            {loading ? "Creating Account..." : "Create Account"}
          </button>

        </form>

        <p className="text-center text-slate-400 mt-6">
          Already have an account?

          <a href="/login" className="text-blue-400 ml-1">
            Login
          </a>
        </p>

      </div>
    </main>
  );
}