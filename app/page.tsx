export default function Home() {
  return (
    <main className="min-h-screen bg-slate-950 text-white">

      {/* NAVBAR */}
      <nav className="flex flex-wrap items-center justify-between gap-4 px-8 py-6 border-b border-slate-800">
        <a href="/" className="text-2xl font-bold text-blue-400">
          MentorConnect
        </a>

        <div className="flex flex-wrap gap-6 items-center">
          <a href="#features" className="hover:text-blue-400">
            Features
          </a>

          <a href="#about" className="hover:text-blue-400">
            About
          </a>

          <a
            href="/login"
            className="hover:text-blue-400"
          >
            Login
          </a>

          <a
            href="/signup"
            className="bg-blue-600 px-5 py-2 rounded-lg hover:bg-blue-700"
          >
            Get Started
          </a>
        </div>
      </nav>

      {/* HERO SECTION */}
      <section className="text-center px-6 py-28">
        <p className="text-blue-400 font-semibold mb-5">
          LEARN • CONNECT • GROW
        </p>

        <h2 className="text-5xl md:text-6xl font-bold leading-tight">
          Learn Better with
          <span className="text-blue-400">
            {" "}Personal Mentorship
          </span>
        </h2>

        <p className="text-slate-400 text-lg max-w-2xl mx-auto mt-6">
          Connect with expert mentors, write code together,
          share knowledge and grow your programming skills.
        </p>

        <div className="flex flex-wrap justify-center gap-4 mt-9">
          <a
            href="/mentors"
            className="bg-blue-600 px-7 py-3 rounded-lg font-semibold hover:bg-blue-700"
          >
            Find a Mentor
          </a>

          <a
            href="#about"
            className="border border-slate-600 px-7 py-3 rounded-lg hover:bg-slate-800"
          >
            Learn More
          </a>
        </div>
      </section>

      {/* FEATURES */}
      <section id="features" className="px-8 pb-24">
        <h2 className="text-3xl font-bold text-center mb-12">
          Everything You Need to Learn
        </h2>

        <div className="grid md:grid-cols-3 gap-7 max-w-6xl mx-auto">

          <div className="bg-slate-900 p-8 rounded-2xl border border-slate-800">
            <div className="text-4xl mb-5">💻</div>
            <h3 className="text-xl font-bold mb-3">
              Shared Code Editor
            </h3>
            <p className="text-slate-400">
              Write and edit code together with your mentor in real time.
            </p>
          </div>

          <div className="bg-slate-900 p-8 rounded-2xl border border-slate-800">
            <div className="text-4xl mb-5">🎥</div>
            <h3 className="text-xl font-bold mb-3">
              Video Sessions
            </h3>
            <p className="text-slate-400">
              Communicate face-to-face with your mentor through video calls.
            </p>
          </div>

          <div className="bg-slate-900 p-8 rounded-2xl border border-slate-800">
            <div className="text-4xl mb-5">💬</div>
            <h3 className="text-xl font-bold mb-3">
              Live Chat
            </h3>
            <p className="text-slate-400">
              Share ideas, ask questions and discuss your code instantly.
            </p>
          </div>

        </div>
      </section>

      {/* ABOUT */}
      <section
        id="about"
        className="text-center py-16 px-6 bg-slate-900"
      >
        <h2 className="text-3xl font-bold">
          Grow Your Skills with the Right Mentor
        </h2>

        <p className="text-slate-400 mt-4">
          One platform. One mentor. Endless possibilities.
        </p>

        <a
          href="/signup"
          className="inline-block mt-7 bg-blue-600 px-7 py-3 rounded-lg hover:bg-blue-700"
        >
          Join MentorConnect
        </a>
      </section>

      {/* FOOTER */}
      <footer className="text-center py-7 text-slate-500">
        © 2026 MentorConnect. All rights reserved.
      </footer>

    </main>
  );
}