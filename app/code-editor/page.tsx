"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function CodeEditorPage() {
  const router = useRouter();

  const [language, setLanguage] = useState("javascript");

  const [code, setCode] = useState(
    'console.log("Hello, MentorConnect!");'
  );

  const [output, setOutput] = useState("");

  function handleRunCode() {
    if (language === "javascript") {
      try {
        const logs: string[] = [];

        const customConsole = {
          log: (...values: unknown[]) => {
            logs.push(values.map(String).join(" "));
          }
        };

        const run = new Function(
          "console",
          code
        );

        run(customConsole);

        setOutput(logs.join("\n") || "Code executed successfully!");
      } catch (error) {
        setOutput(
          error instanceof Error
            ? error.message
            : "Something went wrong!"
        );
      }
    } else {
      setOutput(
        `JavaScript execution is currently supported. ${language} execution will be added later.`
      );
    }
  }

  function handleClearCode() {
    setCode("");
    setOutput("");
  }

  return (
    <main className="min-h-screen bg-slate-950 text-white p-6">

      <div className="max-w-6xl mx-auto">

        {/* Header */}
        <div className="flex flex-wrap justify-between items-center gap-4 mb-8">

          <div>
            <h1 className="text-3xl font-bold text-blue-400">
              Shared Code Editor 💻
            </h1>

            <p className="text-slate-400 mt-2">
              Write and test your programming code.
            </p>
          </div>

          <button
            onClick={() => router.push("/mentor-dashboard")}
            className="bg-slate-700 px-5 py-2 rounded-lg hover:bg-slate-600"
          >
            ← Dashboard
          </button>

        </div>

        {/* Editor Card */}
        <div className="bg-slate-900 p-6 rounded-2xl border border-slate-700">

          {/* Language Selection */}
          <div className="flex flex-wrap justify-between items-center gap-4 mb-5">

            <label className="font-semibold">
              Select Language:
            </label>

            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="bg-slate-800 border border-slate-600 p-3 rounded-lg"
            >
              <option value="javascript">JavaScript</option>
              <option value="python">Python</option>
              <option value="java">Java</option>
              <option value="cpp">C++</option>
            </select>

          </div>

          {/* Code Input */}
          <label className="block font-semibold mb-3">
            Write Your Code:
          </label>

          <textarea
            value={code}
            onChange={(e) => setCode(e.target.value)}
            spellCheck={false}
            placeholder="Write your code here..."
            className="w-full h-80 bg-slate-950 border border-slate-700 rounded-xl p-5 font-mono text-green-400 outline-none resize-y"
          />

          {/* Buttons */}
          <div className="flex gap-4 mt-5">

            <button
              onClick={handleRunCode}
              className="bg-green-600 px-6 py-3 rounded-lg font-semibold hover:bg-green-700"
            >
              ▶ Run Code
            </button>

            <button
              onClick={handleClearCode}
              className="bg-red-600 px-6 py-3 rounded-lg font-semibold hover:bg-red-700"
            >
              Clear Code
            </button>

          </div>

          {/* Output */}
          <div className="mt-8">

            <h2 className="text-xl font-bold mb-3">
              Output
            </h2>

            <pre className="bg-black border border-slate-700 rounded-xl p-5 min-h-28 whitespace-pre-wrap text-green-400">
              {output || "Your output will appear here..."}
            </pre>

          </div>

        </div>

      </div>

    </main>
  );
}