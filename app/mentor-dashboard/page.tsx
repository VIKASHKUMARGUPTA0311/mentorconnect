"use client";

import { useRouter } from "next/navigation";

export default function MentorDashboard() {
  const router = useRouter();

  function handleLogout() {
    localStorage.removeItem("loggedInUser");
    router.push("/login");
  }

  return (
    <main className="min-h-screen bg-slate-950 text-white">

      {/* Navbar */}
      <nav className="flex justify-between items-center p-6 border-b border-slate-800">
        <h1 className="text-2xl font-bold text-blue-400">
          MentorConnect
        </h1>

        <button
          onClick={handleLogout}
          className="bg-red-600 px-5 py-2 rounded-lg hover:bg-red-700"
        >
          Logout
        </button>
      </nav>

      {/* Welcome Section */}
      <section className="p-10">
        <h2 className="text-3xl font-bold">
          Welcome, Mentor! 👋
        </h2>

        <p className="text-slate-400 mt-2">
          Manage your students and mentorship sessions.
        </p>
      </section>

      {/* Dashboard Cards */}
      <section className="px-10 pb-10 grid md:grid-cols-3 gap-6">

        {/* Student Requests */}
        <div className="bg-slate-900 p-7 rounded-2xl border border-slate-700">
          <div className="text-4xl mb-4">📩</div>
          <h3 className="text-xl font-bold">Student Requests</h3>
          <p className="text-slate-400 mt-2">
            View new mentorship requests from students.
          </p>
          <button
            onClick={() => router.push("/mentor-requests")}
            className="mt-5 bg-blue-600 px-5 py-2 rounded-lg hover:bg-blue-700"
          >
            View Requests
          </button>
        </div>

        {/* My Students */}
        <div className="bg-slate-900 p-7 rounded-2xl border border-slate-700">
          <div className="text-4xl mb-4">👨‍🎓</div>
          <h3 className="text-xl font-bold">My Students</h3>
          <p className="text-slate-400 mt-2">
            View and manage your students.
          </p>
          <button
            onClick={() => router.push("/my-students")}
            className="mt-5 bg-blue-600 px-5 py-2 rounded-lg hover:bg-blue-700"
          >
            View Students
          </button>
        </div>

        {/* Manage Sessions */}
        <div className="bg-slate-900 p-7 rounded-2xl border border-slate-700">
          <div className="text-4xl mb-4">📅</div>
          <h3 className="text-xl font-bold">Manage Sessions</h3>
          <p className="text-slate-400 mt-2">
            Schedule and manage mentorship sessions.
          </p>
          <button
            onClick={() => router.push("/manage-sessions")}
            className="mt-5 bg-blue-600 px-5 py-2 rounded-lg hover:bg-blue-700"
          >
            Manage Sessions
          </button>
        </div>

        {/* Messages */}
        <div className="bg-slate-900 p-7 rounded-2xl border border-slate-700">
          <div className="text-4xl mb-4">💬</div>
          <h3 className="text-xl font-bold">Messages</h3>
          <p className="text-slate-400 mt-2">
            Communicate with your students.
          </p>
          <button
            onClick={() => router.push("/messages")}
            className="mt-5 bg-blue-600 px-5 py-2 rounded-lg hover:bg-blue-700"
          >
            Open Messages
          </button>
        </div>

        {/* Shared Code Editor */}
        <div className="bg-slate-900 p-7 rounded-2xl border border-slate-700">
          <div className="text-4xl mb-4">💻</div>
          <h3 className="text-xl font-bold">Shared Code Editor</h3>
          <p className="text-slate-400 mt-2">
            Teach coding through collaborative editing.
          </p>
          <button
            onClick={() => router.push("/code-editor")}
            className="mt-5 bg-blue-600 px-5 py-2 rounded-lg hover:bg-blue-700"
          >
            Open Editor
          </button>
        </div>

        {/* My Profile */}
        <div className="bg-slate-900 p-7 rounded-2xl border border-slate-700">
          <div className="text-4xl mb-4">👤</div>
          <h3 className="text-xl font-bold">My Profile</h3>
          <p className="text-slate-400 mt-2">
            Update your mentor profile.
          </p>
          <button
            onClick={() => router.push("/profile")}
            className="mt-5 bg-blue-600 px-5 py-2 rounded-lg hover:bg-blue-700"
          >
            View Profile
          </button>
        </div>

      </section>

      {/* Footer */}
      <footer className="text-center py-6 text-slate-500">
        MentorConnect © 2026
      </footer>

    </main>
  );
}