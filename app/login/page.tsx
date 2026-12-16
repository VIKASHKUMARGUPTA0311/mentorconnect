"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function LoginPage() {
  const router = useRouter();

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setError("");
    setLoading(true);

    const form = new FormData(e.currentTarget);

    const email = String(form.get("email") || "")
      .trim()
      .toLowerCase();

    const password = String(form.get("password") || "");
    const selectedRole = String(form.get("role") || "");

    try {
      // Step 1: Supabase authentication
      const { data, error: loginError } =
        await supabase.auth.signInWithPassword({
          email,
          password,
        });

      if (loginError) {
        throw new Error(
          `Login failed: ${loginError.message}`
        );
      }

      if (!data.user) {
        throw new Error("User authentication failed.");
      }

      // Step 2: Fetch profile from database
      const { data: profile, error: profileError } =
        await supabase
          .from("profiles")
          .select("id, full_name, email, role")
          .eq("id", data.user.id)
          .maybeSingle();

      if (profileError) {
        console.error("Profile fetch error:", profileError);

        throw new Error(
          `Profile database error: ${profileError.message} (Code: ${profileError.code})`
        );
      }

      if (!profile) {
        throw new Error(
          "Profile not found for this account. Please contact support."
        );
      }

      // Step 3: Check account role
      if (profile.role !== selectedRole) {
        await supabase.auth.signOut();

        throw new Error(
          `Your account is registered as ${profile.role}. Please select ${profile.role}.`
        );
      }

      // Step 4: Save basic information for existing demo pages
      const loggedInUser = {
        id: profile.id,
        name: profile.full_name,
        email: profile.email,
        role: profile.role,
      };

      localStorage.setItem(
        "loggedInUser",
        JSON.stringify(loggedInUser)
      );

      // Step 5: Redirect according to role
      if (profile.role === "student") {
        router.replace("/dashboard");
      } else if (profile.role === "mentor") {
        router.replace("/mentor-dashboard");
      } else {
        await supabase.auth.signOut();
        localStorage.removeItem("loggedInUser");

        throw new Error("Invalid account role.");
      }

    } catch (err) {
      console.error("Login error:", err);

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
    <main className="min-h-screen bg-slate-950 flex items-center justify-center px-4">
      <div className="w-full max-w-md bg-slate-900 p-8 rounded-2xl border border-slate-700">

        <h1 className="text-3xl font-bold text-center text-blue-400 mb-2">
          MentorConnect
        </h1>

        <h2 className="text-2xl font-bold text-white text-center mt-6">
          Welcome Back!
        </h2>

        <p className="text-slate-400 text-center mt-2 mb-8">
          Login to continue your learning journey.
        </p>

        <form onSubmit={handleLogin} className="space-y-5">

          <div>
            <label className="block text-white mb-2">
              Email Address
            </label>

            <input
              name="email"
              type="email"
              required
              placeholder="Enter your email"
              className="w-full p-3 rounded-lg bg-slate-800 border border-slate-700 text-white outline-none focus:border-blue-500"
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
              placeholder="Enter your password"
              className="w-full p-3 rounded-lg bg-slate-800 border border-slate-700 text-white outline-none focus:border-blue-500"
            />

            <div className="text-right mt-2">
              <a
                href="/forgot-password"
                className="text-blue-400 text-sm hover:underline"
              >
                Forgot Password?
              </a>
            </div>
          </div>

          <div>
            <label className="block text-white mb-2">
              Login As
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
            <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3">
              <p className="text-red-400 text-sm break-words">
                {error}
              </p>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold p-3 rounded-lg"
          >
            {loading ? "Logging in..." : "Login"}
          </button>

        </form>

        <p className="text-center text-slate-400 mt-6">
          Don't have an account?

          <a href="/signup" className="text-blue-400 ml-1">
            Sign Up
          </a>
        </p>

      </div>
    </main>
  );
}